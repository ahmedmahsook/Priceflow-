import client from "./client";

export const createPayment = (amount, currency = "INR") => {
  return client.post("/payments", {
    amount,
    currency,
  });
};

export const getPayment = (paymentId) => {
  return client.get(`/payments/${paymentId}`);
};

export const verifyPayment = (
  paymentId,
  razorpayPaymentId,
  razorpayOrderId,
  razorpaySignature
) => {
  return client.post(`/payments/${paymentId}/verify`, {
    razorpay_payment_id: razorpayPaymentId,
    razorpay_order_id: razorpayOrderId,
    razorpay_signature: razorpaySignature,
  });
};