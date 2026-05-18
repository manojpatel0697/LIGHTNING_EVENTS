import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import './BookingPage.css';

const SERVICE_CONFIG = {
  balloon_decoration: {
    icon: '🎈',
    title: 'Balloon Decoration',
    price: 5000,
    gradient: 'linear-gradient(135deg, #FF6584, #FF8E53)',
  },
  wedding_planning: {
    icon: '💍',
    title: 'Wedding Planning',
    price: 15000,
    gradient: 'linear-gradient(135deg, #6C63FF, #A855F7)',
  },
  photography: {
    icon: '📸',
    title: 'Photography',
    price: 20000,
    gradient: 'linear-gradient(135deg, #43D9AD, #0EA5E9)',
  },
};

export default function BookingPage() {
  const { service } = useParams();
  const navigate = useNavigate();
  const config = SERVICE_CONFIG[service];

  const [formData, setFormData] = useState({
    requirements: '',
    eventDate: '',
    eventTime: '',
    price: config?.price || 0,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);

  if (!config) {
    return (
      <div className="booking-error">
        <h2>Service not found</h2>
        <button onClick={() => navigate('/dashboard')}>Go Back</button>
      </div>
    );
  }

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleUploadImage = async () => {
    if (!imageFile) return null;

    setUploading(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('image', imageFile);
      const res = await api.post('/upload/image', formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedImage(res.data.image);
      toast.success('Image uploaded!');
      return res.data.image;
    } catch (error) {
      // If cloudinary not configured, use local preview
      console.warn('Image upload failed, using local preview');
      const localImage = { url: imagePreview, publicId: 'local' };
      setUploadedImage(localImage);
      return localImage;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Upload image first if selected
      let referenceImage = uploadedImage;
      if (imageFile && !uploadedImage) {
        referenceImage = await handleUploadImage();
      }

      const payload = {
        service,
        price: formData.price,
        requirements: formData.requirements,
        eventDate: formData.eventDate,
        eventTime: formData.eventTime,
        referenceImage: referenceImage || {},
      };

      await api.post('/bookings', payload);

      toast.success('🎉 Booking confirmed! You will receive a call in 30 seconds.');
      navigate('/my-bookings');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="booking-page fade-in">
      <div className="booking-header" style={{ background: config.gradient }}>
        <button className="back-btn" onClick={() => navigate('/dashboard')}>← Back</button>
        <div className="booking-header-content">
          <span className="booking-service-icon">{config.icon}</span>
          <div>
            <h1>{config.title}</h1>
            <p>Starting from ₹{config.price.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>

      <div className="booking-body">
        <form className="booking-form" onSubmit={handleSubmit}>
          {/* Image Upload */}
          <div className="form-section">
            <h3>📷 Reference Image</h3>
            <p className="form-hint">Upload a reference photo to help us understand your vision</p>

            <div className="image-upload-area" onClick={() => document.getElementById('imageInput').click()}>
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="image-preview" />
              ) : (
                <div className="upload-placeholder">
                  <span>📁</span>
                  <p>Click to upload image</p>
                  <small>JPG, PNG, GIF up to 5MB</small>
                </div>
              )}
            </div>
            <input
              id="imageInput"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              style={{ display: 'none' }}
            />

            {imageFile && !uploadedImage && (
              <button
                type="button"
                className="upload-btn"
                onClick={handleUploadImage}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : '⬆️ Upload Image'}
              </button>
            )}
            {uploadedImage && <p className="upload-success">✅ Image uploaded successfully</p>}
          </div>

          {/* Requirements */}
          <div className="form-section">
            <h3>📝 Additional Requirements</h3>
            <div className="form-group">
              <label>Describe your requirements</label>
              <textarea
                value={formData.requirements}
                onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                placeholder="E.g., I want a pink and gold theme with 200 balloons, heart-shaped arch at the entrance..."
                rows={4}
              />
            </div>
          </div>

          {/* Date & Time */}
          <div className="form-section">
            <h3>📅 Event Date & Time</h3>
            <div className="date-time-grid">
              <div className="form-group">
                <label>Event Date *</label>
                <input
                  type="date"
                  value={formData.eventDate}
                  onChange={(e) => setFormData({ ...formData, eventDate: e.target.value })}
                  min={today}
                  required
                />
              </div>
              <div className="form-group">
                <label>Event Time *</label>
                <input
                  type="time"
                  value={formData.eventTime}
                  onChange={(e) => setFormData({ ...formData, eventTime: e.target.value })}
                  required
                />
              </div>
            </div>
          </div>

          {/* Price */}
          <div className="form-section">
            <h3>💰 Pricing</h3>
            <div className="form-group">
              <label>Budget (₹) — Minimum ₹{config.price.toLocaleString('en-IN')}</label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: parseInt(e.target.value) })}
                min={config.price}
                step={500}
                required
              />
            </div>
          </div>

          {/* AI Call Notice */}
          <div className="ai-notice">
            <div className="ai-notice-icon">🤖</div>
            <div>
              <strong>AI Voice Confirmation</strong>
              <p>After booking, our AI bot will call you in 30 seconds to confirm. It understands English, Hindi, Kannada, and Marathi!</p>
            </div>
          </div>

          {/* Submit */}
          <button type="submit" className="submit-btn" style={{ background: config.gradient }} disabled={submitting}>
            {submitting ? '⏳ Processing...' : '🎉 Confirm Booking'}
          </button>
        </form>

        {/* Summary */}
        <div className="booking-summary">
          <h3>Booking Summary</h3>
          <div className="summary-item">
            <span>Service</span>
            <strong>{config.icon} {config.title}</strong>
          </div>
          <div className="summary-item">
            <span>Starting Price</span>
            <strong>₹{config.price.toLocaleString('en-IN')}</strong>
          </div>
          {formData.eventDate && (
            <div className="summary-item">
              <span>Event Date</span>
              <strong>{new Date(formData.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
            </div>
          )}
          {formData.eventTime && (
            <div className="summary-item">
              <span>Event Time</span>
              <strong>{formData.eventTime}</strong>
            </div>
          )}
          <div className="summary-divider" />
          <div className="summary-item total">
            <span>Your Budget</span>
            <strong>₹{(formData.price || 0).toLocaleString('en-IN')}</strong>
          </div>

          <div className="summary-features">
            <p>✅ Instant booking confirmation</p>
            <p>📞 AI call in 30 seconds</p>
            <p>🌐 Multilingual support</p>
            <p>👑 Dedicated event manager</p>
          </div>
        </div>
      </div>
    </div>
  );
}
