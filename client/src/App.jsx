import React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import ChatAI from "./pages/ChatAI";
import ImageGenerator from "./pages/ImageGenerator";
import WebsiteBuilder from "./pages/WebsiteBuilder";
import TextTools from "./pages/TextTools";
import Profile from "./pages/Profile";
import PublishedSite from "./pages/PublishedSite";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#05050a] text-slate-100">
          <Navbar />

          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/chat" element={<ChatAI />} />
              <Route path="/image-generator" element={<ImageGenerator />} />
              <Route path="/website-builder" element={<WebsiteBuilder />} />
              <Route path="/text-tools" element={<TextTools />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/published/:slug" element={<PublishedSite />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </main>

          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}