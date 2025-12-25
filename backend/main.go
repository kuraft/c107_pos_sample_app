package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"os"
	"sync"

	"github.com/joho/godotenv"
	"github.com/stripe/stripe-go/v84"
	"github.com/stripe/stripe-go/v84/paymentintent"
	"github.com/stripe/stripe-go/v84/refund"
	"github.com/stripe/stripe-go/v84/terminal/reader"
	"github.com/stripe/stripe-go/v84/webhook"
)

type PaymentRequest struct {
	Amount   int64  `json:"amount"`
	ReaderID string `json:"reader_id"`
}

type PaymentResponse struct {
	PaymentIntentID string `json:"payment_intent_id"`
	Status          string `json:"status"`
}

type StatusResponse struct {
	Status string `json:"status"`
	Amount int64  `json:"amount"`
}

type PaymentStatus struct {
	Status string
	Amount int64
}

type CancelRequest struct {
	ReaderID string `json:"reader_id"`
}

type CancelResponse struct {
	Error string `json:"error,omitempty"`
}

type RefundRequest struct {
	PaymentIntentID string `json:"payment_intent_id"`
	Amount          int64  `json:"amount"`
}

type RefundResponse struct {
	RefundID string `json:"refund_id,omitempty"`
	Status   string `json:"status,omitempty"`
	Error    string `json:"error,omitempty"`
}

type ReaderInfo struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Status string `json:"status"`
}

type ReadersResponse struct {
	Readers []ReaderInfo `json:"readers"`
}

var (
	paymentData  = make(map[string]PaymentStatus)
	paymentMutex sync.RWMutex
)

func main() {
	godotenv.Load()
	stripe.Key = os.Getenv("STRIPE_SECRET_KEY")
	if stripe.Key == "" {
		slog.Error("STRIPE_SECRET_KEY is not set")
		os.Exit(1)
	}

	http.HandleFunc("/payments", cors(logRequest(handlePayment)))
	http.HandleFunc("/payments/status", cors(logRequest(handlePaymentStatus)))
	http.HandleFunc("/payments/cancel", cors(logRequest(handleCancel)))
	http.HandleFunc("/payments/refund", cors(logRequest(handleRefund)))
	http.HandleFunc("/readers", cors(logRequest(handleReaders)))
	http.HandleFunc("/webhooks/stripe", logRequest(handleWebhook))

	slog.Info("Server starting", "port", 8080)
	if err := http.ListenAndServe(":8080", nil); err != nil {
		slog.Error("Server failed", "error", err)
		os.Exit(1)
	}
}

func logRequest(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		slog.Info("Request", "method", r.Method, "path", r.URL.Path)
		next(w, r)
	}
}

func cors(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "*")
		w.Header().Set("Access-Control-Allow-Headers", "*")
		if r.Method == "OPTIONS" {
			w.WriteHeader(200)
			return
		}
		next(w, r)
	}
}

func respond(w http.ResponseWriter, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if err := json.NewEncoder(w).Encode(data); err != nil {
		slog.Error("Failed to encode JSON response", "error", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
	}
}

func handlePayment(w http.ResponseWriter, r *http.Request) {
	var req PaymentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		slog.Error("Failed to decode payment request", "error", err)
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	if req.ReaderID == "" {
		http.Error(w, "Invalid reader_id", http.StatusBadRequest)
		return
	}

	if req.Amount <= 0 {
		http.Error(w, "Invalid amount", http.StatusBadRequest)
		return
	}

	pi, err := paymentintent.New(&stripe.PaymentIntentParams{
		Amount:             stripe.Int64(req.Amount),
		Currency:           stripe.String(stripe.CurrencyJPY),
		PaymentMethodTypes: stripe.StringSlice([]string{"card_present"}),
		CaptureMethod:      stripe.String(stripe.PaymentIntentCaptureMethodAutomatic),
	})
	if err != nil {
		slog.Error("Failed to create payment intent", "error", err)
		http.Error(w, "Failed to create payment", http.StatusInternalServerError)
		return
	}

	paymentMutex.Lock()
	paymentData[pi.ID] = PaymentStatus{Status: string(pi.Status), Amount: pi.Amount}
	paymentMutex.Unlock()

	if req.ReaderID != "" {
		slog.Info("Processing payment with reader")
		_, err := reader.ProcessPaymentIntent(req.ReaderID, &stripe.TerminalReaderProcessPaymentIntentParams{
			PaymentIntent: stripe.String(pi.ID),
		})
		if err != nil {
			slog.Error("Failed to process payment with reader", "error", err)
		} else {
			slog.Info("Successfully sent payment to reader")
		}
	}

	respond(w, PaymentResponse{
		PaymentIntentID: pi.ID,
		Status:          string(pi.Status),
	})
}

func handlePaymentStatus(w http.ResponseWriter, r *http.Request) {
	paymentIntentID := r.URL.Query().Get("payment_intent_id")
	if paymentIntentID == "" {
		http.Error(w, "Missing payment_intent_id", http.StatusBadRequest)
		return
	}

	pi, err := paymentintent.Get(paymentIntentID, nil)
	if err != nil {
		slog.Error("Failed to get payment from Stripe", "error", err)
		http.Error(w, "Payment not found", 404)
		return
	}

	respond(w, StatusResponse{Status: string(pi.Status), Amount: pi.Amount})
}

func handleCancel(w http.ResponseWriter, r *http.Request) {
	var req CancelRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		slog.Error("Failed to decode cancel request", "error", err)
		respond(w, CancelResponse{Error: "Invalid JSON"})
		return
	}

	if req.ReaderID == "" {
		respond(w, CancelResponse{Error: "Missing reader_id"})
		return
	}

	_, err := reader.CancelAction(req.ReaderID, &stripe.TerminalReaderCancelActionParams{})
	if err != nil {
		slog.Error("Failed to cancel", "error", err)
		respond(w, CancelResponse{Error: "Failed to cancel"})
		return
	}
	respond(w, CancelResponse{})
}

func handleRefund(w http.ResponseWriter, r *http.Request) {
	var req RefundRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		slog.Error("Failed to decode refund request", "error", err)
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	if req.PaymentIntentID == "" {
		http.Error(w, "Missing payment_intent_id", http.StatusBadRequest)
		return
	}

	params := &stripe.RefundParams{PaymentIntent: stripe.String(req.PaymentIntentID)}
	if req.Amount > 0 {
		params.Amount = stripe.Int64(req.Amount)
	}

	ref, err := refund.New(params)
	if err != nil {
		var msg string
		if stripeErr, ok := err.(*stripe.Error); ok {
			switch stripeErr.Code {
			case stripe.ErrorCodeChargeAlreadyRefunded:
				msg = "既に返金済みです"
			case stripe.ErrorCodePaymentIntentUnexpectedState:
				msg = "決済が完了していません"
			default:
				msg = "返金処理に失敗しました"
			}
		} else {
			msg = "返金処理に失敗しました"
		}
		slog.Error("Refund failed", "error", err)
		respond(w, RefundResponse{Error: msg})
		return
	}
	respond(w, RefundResponse{RefundID: ref.ID, Status: string(ref.Status)})
}

func handleReaders(w http.ResponseWriter, r *http.Request) {
	i := reader.List(&stripe.TerminalReaderListParams{})
	var readers []ReaderInfo
	for i.Next() {
		r := i.TerminalReader()
		readers = append(readers, ReaderInfo{ID: r.ID, Label: r.Label, Status: string(r.Status)})
	}
	respond(w, ReadersResponse{Readers: readers})
}

func handleWebhook(w http.ResponseWriter, r *http.Request) {
	payload, err := io.ReadAll(r.Body)
	if err != nil {
		slog.Error("Failed to read webhook payload", "error", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	event, err := webhook.ConstructEvent(payload, r.Header.Get("Stripe-Signature"), os.Getenv("STRIPE_WEBHOOK_SECRET"))
	if err != nil {
		slog.Error("Webhook signature verification failed", "error", err)
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if event.Type == "terminal.reader.action_failed" || event.Type == "terminal.reader.action_succeeded" {
		var terminalReader stripe.TerminalReader
		if err := json.Unmarshal(event.Data.Raw, &terminalReader); err != nil {
			slog.Error("Failed to unmarshal terminal reader data", "error", err)
			respond(w, map[string]bool{"received": true})
			return
		}

		if terminalReader.Action != nil && terminalReader.Action.ProcessPaymentIntent != nil && terminalReader.Action.ProcessPaymentIntent.PaymentIntent != nil {
			paymentIntentID := terminalReader.Action.ProcessPaymentIntent.PaymentIntent.ID
			var status string
			switch event.Type {
			case "terminal.reader.action_succeeded":
				status = "succeeded"
			case "terminal.reader.action_failed":
				status = "requires_payment_method"
			}

			paymentMutex.Lock()
			if existing, ok := paymentData[paymentIntentID]; ok {
				paymentData[paymentIntentID] = PaymentStatus{Status: status, Amount: existing.Amount}
			}
			slog.Info("Updated payment status from terminal webhook")
			paymentMutex.Unlock()
		}
	} else {
		slog.Info("Ignoring webhook event")
	}

	respond(w, map[string]bool{"received": true})
}
