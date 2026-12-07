import axios from 'axios';

const configured = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';
export const api = axios.create({ baseURL: configured, timeout: 8000, headers: { 'Content-Type': 'application/json' } });
export const errorMessage = (error) => error.response?.data?.error || 'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ API.';
export const money = (amount) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount || 0);
