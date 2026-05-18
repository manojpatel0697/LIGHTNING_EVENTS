import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './DashboardPage.css';

const SERVICES = [
  {
    id: 'balloon_decoration',
    icon: '🎈',
    title: 'Balloon Decoration',
    description: 'Transform your venue with stunning balloon arrangements for any occasion.',
    price: '₹5,000',
    priceNote: 'Starting price',
    features: ['Custom designs', 'All occasions', 'Same-day setup', 'Premium quality'],
    gradient: 'linear-gradient(135deg, #FF6584, #FF8E53)',
  },
  {
    id: 'wedding_planning',
    icon: '💍',
    title: 'Wedding Planning',
    description: 'Complete wedding management from venue selection to the final dance.',
    price: '₹15,000',
    priceNote: 'Starting price',
    features: ['Full coordination', 'Vendor management', 'Decor & catering', 'Day-of support'],
    gradient: 'linear-gradient(135deg, #6C63FF, #A855F7)',
  },
  {
    id: 'photography',
    icon: '📸',
    title: 'Photography',
    description: 'Professional photography to capture every precious moment of your event.',
    price: '₹20,000',
    priceNote: 'Starting price',
    features: ['HD photos & video', 'Edited gallery', 'Same-day previews', 'Online delivery'],
    gradient: 'linear-gradient(135deg, #43D9AD, #0EA5E9)',
  },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="dashboard fade-in">
      {/* Hero */}
      <div className="dashboard-hero">
        <div className="hero-content">
          <h1>Welcome back, {user?.name?.split(' ')[0]}! 👋</h1>
          <p>Plan your perfect event with our AI-powered booking system. Get a confirmation call in your language!</p>
          <div className="hero-badges">
            <span className="badge">🤖 AI Voice Confirmation</span>
            <span className="badge">🌐 Multilingual Support</span>
            <span className="badge">⚡ Instant Booking</span>
          </div>
        </div>
        <div className="hero-illustration">🎊</div>
      </div>

      {/* Services */}
      <div className="services-section">
        <h2>Our Services</h2>
        <p className="section-subtitle">Choose a service to get started. Our AI bot will call you to confirm!</p>

        <div className="services-grid">
          {SERVICES.map((service) => (
            <div key={service.id} className="service-card">
              <div className="service-icon-wrap" style={{ background: service.gradient }}>
                <span className="service-icon">{service.icon}</span>
              </div>

              <div className="service-body">
                <h3>{service.title}</h3>
                <p>{service.description}</p>

                <ul className="service-features">
                  {service.features.map((f) => (
                    <li key={f}>✓ {f}</li>
                  ))}
                </ul>
              </div>

              <div className="service-footer">
                <div className="service-price">
                  <span className="price-amount">{service.price}</span>
                  <span className="price-note">{service.priceNote}</span>
                </div>
                <button
                  className="book-btn"
                  style={{ background: service.gradient }}
                  onClick={() => navigate(`/book/${service.id}`)}
                >
                  Book Now →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* How it works */}
      <div className="how-it-works">
        <h2>How It Works</h2>
        <div className="steps-grid">
          {[
            { step: '1', icon: '📋', title: 'Book a Service', desc: 'Select your service, upload reference images, and set your date.' },
            { step: '2', icon: '📞', title: 'AI Calls You', desc: 'Our AI bot calls you in 30 seconds to confirm your booking.' },
            { step: '3', icon: '🌐', title: 'Speak Your Language', desc: 'Respond in English, Hindi, Kannada, or Marathi — AI understands all!' },
            { step: '4', icon: '✅', title: 'Booking Confirmed', desc: 'Your booking is confirmed and our team gets notified instantly.' },
          ].map((item) => (
            <div key={item.step} className="step-card">
              <div className="step-number">{item.step}</div>
              <div className="step-icon">{item.icon}</div>
              <h4>{item.title}</h4>
              <p>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
