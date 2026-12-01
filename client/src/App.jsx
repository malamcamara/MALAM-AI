import React from 'react';
import { Route, Routes } from 'react-router-dom';
import AuthModal from './components/AuthModal';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ChatAI from './pages/ChatAI';
import DocumentGenerator from './pages/DocumentGenerator';
import Home from './pages/Home';
import ImageGenerator from './pages/ImageGenerator';
import Profile from './pages/Profile';
import PublishedSite from './pages/PublishedSite';
import TextTools from './pages/TextTools';
import WebsiteBuilder from './pages/WebsiteBuilder';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#05050A] text-slate-100">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/chat" element={<ChatAI />} />
          <Route path="/image-generator" element={<ImageGenerator />} />
          <Route path="/imagens" element={<ImageGenerator />} />
          <Route path="/website-builder" element={<WebsiteBuilder />} />
          <Route path="/criador-sites" element={<WebsiteBuilder />} />
          <Route path="/text-tools" element={<TextTools mode="writer" />} />
          <Route path="/escritor" element={<TextTools mode="writer" />} />
          <Route path="/tradutor" element={<TextTools mode="translator" />} />
          <Route path="/ideias" element={<TextTools mode="ideas" />} />
          <Route path="/document-generator" element={<DocumentGenerator />} />
          <Route path="/documentos" element={<DocumentGenerator />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/perfil" element={<Profile />} />
          <Route path="/published/:slug" element={<PublishedSite />} />
          <Route path="/site/:id" element={<PublishedSite />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
      <AuthModal />
    </div>
  );
}