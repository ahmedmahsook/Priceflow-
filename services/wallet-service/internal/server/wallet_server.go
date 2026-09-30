package server

import (
	"context"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/service"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type WalletServer struct {
	pb.UnimplementedWalletServiceServer
	walletService *service.WalletService
}

func NewWalletServer(walletService *service.WalletService) *WalletServer {
	return &WalletServer{
		walletService: walletService,
	}
}

func (s *WalletServer) GetOrCreateWallet(
	ctx context.Context,
	req *pb.GetWalletRequest,
) (*pb.GetWalletResponse, error) {
	wallet, err := s.walletService.GetOrCreateWallet(
		ctx,
		req.UserId,
	)
	if err != nil {
		return nil, err
	}

	return &pb.GetWalletResponse{
		Wallet: &pb.Wallet{
			UserId:           wallet.UserID,
			AvailableBalance: wallet.AvailableBalance,
			HeldBalance:      wallet.HeldBalance,
			CreatedAt:        timestamppb.New(wallet.CreatedAt),
		},
	}, nil
}
func (s *WalletServer) Deposit(ctx context.Context, req *pb.DepositRequest) (*pb.DepositResponse, error) {
	err := s.walletService.Deposit(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.DepositResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.DepositResponse{
		Success: true,
	}, nil
}
func (s *WalletServer) Hold(ctx context.Context, req *pb.HoldRequest) (*pb.HoldResponse, error) {
	err := s.walletService.Hold(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.HoldResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.HoldResponse{
		Success: true,
	}, nil
}
func (s *WalletServer) Release(ctx context.Context, req *pb.ReleaseRequest) (*pb.ReleaseResponse, error) {
	err := s.walletService.Release(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.ReleaseResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.ReleaseResponse{
		Success: true,
	}, nil
}
func (s *WalletServer) Deduct(ctx context.Context, req *pb.DeductRequest) (*pb.DeductResponse, error) {
	err := s.walletService.Deduct(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.DeductResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.DeductResponse{
		Success: true,
	}, nil
}
func (s *WalletServer) GetActiveHolds(ctx context.Context, req *pb.GetActiveHoldsRequest) (*pb.GetActiveHoldsResponse, error) {
	if req.UserId == "" {
		return &pb.GetActiveHoldsResponse{}, status.Error(
			codes.InvalidArgument,
			"user id is required",
		)
	}

	holds, err := s.walletService.GetActiveHolds(ctx, req.UserId)
	if err != nil {
		return nil, status.Error(
			codes.Internal,
			"failed to get active holds",
		)
	}

	resp := &pb.GetActiveHoldsResponse{
		Holds: make([]*pb.WalletHold, 0, len(holds)),
	}

	for _, hold := range holds {
		resp.Holds = append(resp.Holds, &pb.WalletHold{
			Id:          hold.ID,
			UserId:      hold.UserID,
			Amount:      hold.Amount,
			ReferenceId: hold.ReferenceID,
			CreatedAt:   timestamppb.New(hold.CreatedAt),
		})
	}

	return resp, nil
}
func (s *WalletServer) GetTransactions(ctx context.Context, req *pb.GetTransactionsRequest) (*pb.GetTransactionsResponse, error) {
	if req.UserId == "" {
		return &pb.GetTransactionsResponse{}, status.Error(
			codes.InvalidArgument,
			"user id is required",
		)
	}

	limit := int(req.Limit)
	offset := int(req.Offset)

	if limit <= 0 {
		limit = 20
	}

	if limit > 100 {
		limit = 100
	}

	if offset < 0 {
		offset = 0
	}

	transactions, err := s.walletService.GetTransactions(
		ctx,
		req.UserId,
		limit,
		offset,
	)
	if err != nil {
		return nil, status.Error(
			codes.Internal,
			"failed to get transactions",
		)
	}

	resp := &pb.GetTransactionsResponse{
		Transactions: make([]*pb.WalletTransaction, 0, len(transactions)),
	}

	for _, tx := range transactions {
		resp.Transactions = append(resp.Transactions, &pb.WalletTransaction{
			Id:          tx.ID,
			UserId:      tx.UserID,
			Type:        string(tx.Type),
			Amount:      tx.Amount,
			ReferenceId: tx.ReferenceID,
			CreatedAt:   timestamppb.New(tx.CreatedAt),
		})
	}

	return resp, nil
}
func (s *WalletServer) GetPlatformWallet(ctx context.Context, req *pb.GetPlatformWalletRequest) (*pb.GetWalletResponse, error) {
	wallet, err := s.walletService.GetPlatformWallet(ctx)
	if err != nil {
		return nil, err
	}

	return &pb.GetWalletResponse{
		Wallet: &pb.Wallet{
			UserId:           wallet.UserID,
			AvailableBalance: wallet.AvailableBalance,
			HeldBalance:      wallet.HeldBalance,
			CreatedAt:        timestamppb.New(wallet.CreatedAt),
		},
	}, nil
}
func (s *WalletServer) SellerPayout(ctx context.Context, req *pb.SellerPayoutRequest) (*pb.SellerPayoutResponse, error) {
	err := s.walletService.SellerPayout(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.SellerPayoutResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.SellerPayoutResponse{
		Success: true,
	}, nil
}

func (s *WalletServer) PlatformFee(ctx context.Context, req *pb.PlatformFeeRequest) (*pb.PlatformFeeResponse, error) {
	err := s.walletService.PlatformFee(
		ctx,
		req.UserId,
		req.Amount,
		req.ReferenceId,
	)
	if err != nil {
		return &pb.PlatformFeeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.PlatformFeeResponse{
		Success: true,
	}, nil
}
func (s *WalletServer) GetTotalByTransactionType(ctx context.Context, req *pb.GetTotalByTransactionTypeRequest) (*pb.GetTotalByTransactionTypeResponse, error) {
	total, err := s.walletService.GetTotalByTransactionType(ctx, req.Type)
	if err != nil {
		return nil, err
	}

	return &pb.GetTotalByTransactionTypeResponse{
		Total: total,
	}, nil
}