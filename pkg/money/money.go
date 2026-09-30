package money

import "fmt"

const PaisePerRupee int64 = 100

type Amount int64

func FromRupees(rupees int64) (Amount, error) {
	if rupees <= 0 {
		return 0, fmt.Errorf("amount must be greater than zero")
	}

	if rupees > (1<<63-1)/PaisePerRupee {
		return 0, fmt.Errorf("amount is too large")
	}

	return Amount(rupees * PaisePerRupee), nil
}

func (a Amount) Paise() int64 {
	return int64(a)
}

type DisplayAmount struct {
	Amount   string `json:"amount"`
	Currency string `json:"currency"`
}

func (a Amount) Display() DisplayAmount {
	paise := int64(a)

	rupees := paise / PaisePerRupee
	remainder := paise % PaisePerRupee

	return DisplayAmount{
		Amount:   fmt.Sprintf("%d.%02d", rupees, remainder),
		Currency: "INR",
	}
}