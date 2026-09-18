import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

import DashboardPage from "./pages/DashboardPage";
import AuctionListPage from "./pages/AuctionListPage";
import AuctionDetailPage from "./pages/AuctionDetailPage";
import CreateAuctionPage from "./pages/CreateAuctionPage";
import MyBidsPage from "./pages/MyBidsPage";
import MatchesPage from "./pages/MatchesPage";
import WatchlistPage from "./pages/WatchlistPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import AdminPage from "./pages/AdminPage";
import SettingsPage from "./pages/SettingsPage";
import WalletPage from "./pages/WalletPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";

function AppShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FF] font-body text-[#3F4946]">
      <Navbar />
      <main className="flex-1 pb-16">{children}</main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Admin Route - Dedicated Admin Layout with Left Sidebar */}
          <Route path="/admin" element={<AdminPage />} />

          {/* Public Customer Routes - Standard AppShell Header/Footer */}
          <Route
            path="*"
            element={
              <AppShell>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/auctions" element={<AuctionListPage />} />
                  <Route path="/auctions/:id" element={<AuctionDetailPage />} />
                  <Route path="/create-auction" element={<CreateAuctionPage />} />
                  <Route path="/bids" element={<MyBidsPage />} />
                  <Route path="/wallet" element={<WalletPage />} />
                  <Route path="/matches" element={<MatchesPage />} />
                  <Route path="/watchlist" element={<WatchlistPage />} />
                  {/* <Route path="/analytics" element={<AnalyticsPage />} /> */}
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                </Routes>
              </AppShell>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;