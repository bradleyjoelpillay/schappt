import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Clock, User, Phone, Mail, CheckCircle, XCircle, HeartPulse, Briefcase, Sparkles, ArrowRight, Star, Shield, Users } from 'lucide-react';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Textarea } from './components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { toast } from 'sonner';
import './App.css';

// Get backend URL from environment
const API_BASE_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';

function App() {
  const [currentPage, setCurrentPage] = useState('home');
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [loading, setLoading] = useState(false);

  // Auth forms
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: ''
  });

  // Booking form
  const [bookingForm, setBookingForm] = useState({
    notes: '',
    clientInfo: {}
  });

  // Configure axios defaults
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserProfile();
    }
  }, [token]);

  // Fetch initial data
  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchUserProfile = async () => {
    try {
      // For now, we'll get user info from token or set a default
      const userData = JSON.parse(localStorage.getItem('user') || '{}');
      setUser(userData);
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/categories`);
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories:', error);
      toast.error('Failed to load categories');
    }
  };

  const fetchServices = async (categoryId = null) => {
    try {
      const url = categoryId 
        ? `${API_BASE_URL}/api/services?category_id=${categoryId}`
        : `${API_BASE_URL}/api/services`;
      const response = await axios.get(url);
      setServices(response.data);
    } catch (error) {
      console.error('Error fetching services:', error);
      toast.error('Failed to load services');
    }
  };

  const fetchAppointments = async () => {
    if (!token) return;
    try {
      const response = await axios.get(`${API_BASE_URL}/api/appointments`);
      setAppointments(response.data);
    } catch (error) {
      console.error('Error fetching appointments:', error);
      toast.error('Failed to load appointments');
    }
  };

  const fetchAvailability = async (serviceId, date) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/appointments/availability/${serviceId}?date=${date}`);
      setAvailableSlots(response.data.available_slots);
    } catch (error) {
      console.error('Error fetching availability:', error);
      toast.error('Failed to load available time slots');
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const endpoint = authMode === 'login' ? 'login' : 'register';
      const response = await axios.post(`${API_BASE_URL}/api/auth/${endpoint}`, authForm);
      
      const { token: newToken, user: userData } = response.data;
      
      setToken(newToken);
      setUser(userData);
      localStorage.setItem('token', newToken);
      localStorage.setItem('user', JSON.stringify(userData));
      
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
      
      toast.success(`${authMode === 'login' ? 'Logged in' : 'Registered'} successfully!`);
      setCurrentPage('home');
      
      // Reset form
      setAuthForm({ name: '', email: '', password: '', phone: '' });
      
    } catch (error) {
      const message = error.response?.data?.detail || 'Authentication failed';
      toast.error(message);
    }
    
    setLoading(false);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete axios.defaults.headers.common['Authorization'];
    setCurrentPage('home');
    toast.success('Logged out successfully');
  };

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setCurrentPage('services');
    fetchServices(category.id);
  };

  const handleServiceSelect = (service) => {
    setSelectedService(service);
    setCurrentPage('booking');
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (!selectedService || !selectedDate || !selectedTime) {
      toast.error('Please select service, date and time');
      return;
    }

    setLoading(true);
    
    try {
      const response = await axios.post(`${API_BASE_URL}/api/appointments`, {
        service_id: selectedService.id,
        appointment_date: selectedDate,
        start_time: selectedTime,
        notes: bookingForm.notes,
        client_info: bookingForm.clientInfo
      });
      
      toast.success('Appointment booked successfully!');
      setCurrentPage('dashboard');
      fetchAppointments();
      
      // Reset booking form
      setBookingForm({ notes: '', clientInfo: {} });
      setSelectedDate('');
      setSelectedTime('');
      
    } catch (error) {
      const message = error.response?.data?.detail || 'Failed to book appointment';
      toast.error(message);
    }
    
    setLoading(false);
  };

  const handleCancelAppointment = async (appointmentId) => {
    try {
      await axios.put(`${API_BASE_URL}/api/appointments/${appointmentId}/cancel`);
      toast.success('Appointment cancelled successfully');
      fetchAppointments();
    } catch (error) {
      toast.error('Failed to cancel appointment');
    }
  };

  const getCategoryIcon = (iconName) => {
    switch (iconName) {
      case 'heart-pulse': return <HeartPulse className="w-6 h-6" />;
      case 'briefcase': return <Briefcase className="w-6 h-6" />;
      case 'sparkles': return <Sparkles className="w-6 h-6" />;
      default: return <Calendar className="w-6 h-6" />;
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (timeString) => {
    return new Date(`2000-01-01T${timeString}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Get tomorrow's date as minimum selectable date
  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  // Home Page
  if (currentPage === 'home') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-2">
                <Calendar className="w-8 h-8 text-blue-600" />
                <span className="text-xl font-bold text-slate-900">BookingPro</span>
              </div>
              
              <nav className="hidden md:flex space-x-8">
                <button onClick={() => setCurrentPage('home')} className="text-slate-700 hover:text-blue-600 transition-colors">
                  Home
                </button>
                <button onClick={() => setCurrentPage('services')} className="text-slate-700 hover:text-blue-600 transition-colors">
                  Services
                </button>
                {user && (
                  <button onClick={() => { setCurrentPage('dashboard'); fetchAppointments(); }} className="text-slate-700 hover:text-blue-600 transition-colors">
                    Dashboard
                  </button>
                )}
              </nav>

              <div className="flex items-center space-x-4">
                {user ? (
                  <div className="flex items-center space-x-3">
                    <span className="text-sm text-slate-700">Welcome, {user.name}</span>
                    <Button variant="outline" onClick={handleLogout}>Logout</Button>
                  </div>
                ) : (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button>Sign In</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle>{authMode === 'login' ? 'Sign In' : 'Create Account'}</DialogTitle>
                        <DialogDescription>
                          {authMode === 'login' ? 'Sign in to book appointments' : 'Create an account to get started'}
                        </DialogDescription>
                      </DialogHeader>
                      
                      <form onSubmit={handleAuth} className="space-y-4">
                        {authMode === 'register' && (
                          <div>
                            <Label htmlFor="name">Full Name</Label>
                            <Input
                              id="name"
                              type="text"
                              value={authForm.name}
                              onChange={(e) => setAuthForm({...authForm, name: e.target.value})}
                              required
                            />
                          </div>
                        )}
                        
                        <div>
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            value={authForm.email}
                            onChange={(e) => setAuthForm({...authForm, email: e.target.value})}
                            required
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="password">Password</Label>
                          <Input
                            id="password"
                            type="password"
                            value={authForm.password}
                            onChange={(e) => setAuthForm({...authForm, password: e.target.value})}
                            required
                          />
                        </div>
                        
                        {authMode === 'register' && (
                          <div>
                            <Label htmlFor="phone">Phone (Optional)</Label>
                            <Input
                              id="phone"
                              type="tel"
                              value={authForm.phone}
                              onChange={(e) => setAuthForm({...authForm, phone: e.target.value})}
                            />
                          </div>
                        )}
                        
                        <Button type="submit" className="w-full" disabled={loading}>
                          {loading ? 'Please wait...' : (authMode === 'login' ? 'Sign In' : 'Create Account')}
                        </Button>
                        
                        <p className="text-center text-sm text-slate-600">
                          {authMode === 'login' ? "Don't have an account?" : "Already have an account?"}
                          <button
                            type="button"
                            onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                            className="ml-1 text-blue-600 hover:underline"
                          >
                            {authMode === 'login' ? 'Sign up' : 'Sign in'}
                          </button>
                        </p>
                      </form>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center">
              <h1 className="text-4xl sm:text-6xl font-bold text-slate-900 mb-6">
                Book Your Perfect
                <span className="text-blue-600 block">Appointment</span>
              </h1>
              <p className="text-xl text-slate-600 mb-8 max-w-3xl mx-auto">
                Professional booking system for healthcare, business services, and wellness appointments. 
                Easy scheduling, trusted providers, seamless experience.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
                <Button size="lg" onClick={() => setCurrentPage('services')} className="px-8 py-4 text-lg">
                  Book Now <ArrowRight className="ml-2 w-5 h-5" />
                </Button>
                <Button variant="outline" size="lg" className="px-8 py-4 text-lg">
                  Learn More
                </Button>
              </div>
              
              {/* Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600 mb-2">500+</div>
                  <div className="text-slate-600">Happy Clients</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600 mb-2">50+</div>
                  <div className="text-slate-600">Expert Providers</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600 mb-2">24/7</div>
                  <div className="text-slate-600">Online Booking</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Categories Section */}
        <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-slate-900 mb-4">Our Services</h2>
              <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                Choose from our comprehensive range of professional services
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {categories.map((category) => (
                <Card 
                  key={category.id} 
                  className="cursor-pointer hover:shadow-lg transition-all duration-300 border-2 hover:border-blue-200 group"
                  onClick={() => handleCategorySelect(category)}
                >
                  <CardHeader className="text-center pb-4">
                    <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-${category.color_theme}-100 text-${category.color_theme}-600 group-hover:scale-110 transition-transform`}>
                      {getCategoryIcon(category.icon)}
                    </div>
                    <CardTitle className="text-xl">{category.name}</CardTitle>
                    <CardDescription className="text-base">{category.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="text-center">
                    <Button variant="outline" className="group-hover:bg-blue-50 group-hover:border-blue-300 transition-colors">
                      View Services <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-slate-900 mb-4">Why Choose BookingPro?</h2>
              <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                Professional, reliable, and user-friendly appointment booking
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-blue-100 flex items-center justify-center">
                  <Shield className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-semibold mb-4">Secure & Private</h3>
                <p className="text-slate-600">Your personal information and appointments are protected with enterprise-grade security.</p>
              </div>
              
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
                  <Users className="w-8 h-8 text-green-600" />
                </div>
                <h3 className="text-xl font-semibold mb-4">Expert Providers</h3>
                <p className="text-slate-600">Work with verified professionals across healthcare, business, and wellness services.</p>
              </div>
              
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-purple-100 flex items-center justify-center">
                  <Star className="w-8 h-8 text-purple-600" />
                </div>
                <h3 className="text-xl font-semibold mb-4">Easy Scheduling</h3>
                <p className="text-slate-600">Book, reschedule, or cancel appointments with just a few clicks, anytime, anywhere.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-slate-900 text-white py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto text-center">
            <div className="flex items-center justify-center space-x-2 mb-6">
              <Calendar className="w-8 h-8 text-blue-400" />
              <span className="text-2xl font-bold">BookingPro</span>
            </div>
            <p className="text-slate-400 mb-8">Professional appointment booking made simple</p>
            <div className="border-t border-slate-800 pt-8">
              <p className="text-slate-500">&copy; 2024 BookingPro. All rights reserved.</p>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Services Page
  if (currentPage === 'services') {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-4">
                <Button variant="ghost" onClick={() => setCurrentPage('home')}>
                  ← Back
                </Button>
                <h1 className="text-xl font-semibold">
                  {selectedCategory ? selectedCategory.name : 'All Services'}
                </h1>
              </div>
              
              {user && (
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-slate-700">Welcome, {user.name}</span>
                  <Button variant="outline" onClick={handleLogout}>Logout</Button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Category Filter */}
          <div className="mb-8">
            <div className="flex flex-wrap gap-3">
              <Button 
                variant={!selectedCategory ? "default" : "outline"} 
                onClick={() => { setSelectedCategory(null); fetchServices(); }}
              >
                All Categories
              </Button>
              {categories.map((category) => (
                <Button 
                  key={category.id}
                  variant={selectedCategory?.id === category.id ? "default" : "outline"}
                  onClick={() => { setSelectedCategory(category); fetchServices(category.id); }}
                  className="flex items-center space-x-2"
                >
                  {getCategoryIcon(category.icon)}
                  <span>{category.name}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((service) => (
              <Card key={service.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{service.name}</CardTitle>
                      <CardDescription className="mt-2">{service.description}</CardDescription>
                    </div>
                    <Badge variant="secondary">${service.price}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-slate-600">
                      <Clock className="w-4 h-4 mr-2" />
                      {service.duration} minutes
                    </div>
                    <div className="flex items-center text-sm text-slate-600">
                      <User className="w-4 h-4 mr-2" />
                      {service.provider_name}
                    </div>
                    {service.requirements && (
                      <div className="text-sm text-slate-600">
                        <strong>Requirements:</strong> {service.requirements}
                      </div>
                    )}
                  </div>
                  
                  {user ? (
                    <Button 
                      onClick={() => handleServiceSelect(service)} 
                      className="w-full"
                    >
                      Book Appointment
                    </Button>
                  ) : (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button className="w-full">Sign In to Book</Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle>Sign In Required</DialogTitle>
                          <DialogDescription>Please sign in to book appointments</DialogDescription>
                        </DialogHeader>
                        
                        <form onSubmit={handleAuth} className="space-y-4">
                          {authMode === 'register' && (
                            <div>
                              <Label htmlFor="name">Full Name</Label>
                              <Input
                                id="name"
                                type="text"
                                value={authForm.name}
                                onChange={(e) => setAuthForm({...authForm, name: e.target.value})}
                                required
                              />
                            </div>
                          )}
                          
                          <div>
                            <Label htmlFor="email">Email</Label>
                            <Input
                              id="email"
                              type="email"
                              value={authForm.email}
                              onChange={(e) => setAuthForm({...authForm, email: e.target.value})}
                              required
                            />
                          </div>
                          
                          <div>
                            <Label htmlFor="password">Password</Label>
                            <Input
                              id="password"
                              type="password"
                              value={authForm.password}
                              onChange={(e) => setAuthForm({...authForm, password: e.target.value})}
                              required
                            />
                          </div>
                          
                          {authMode === 'register' && (
                            <div>
                              <Label htmlFor="phone">Phone (Optional)</Label>
                              <Input
                                id="phone"
                                type="tel"
                                value={authForm.phone}
                                onChange={(e) => setAuthForm({...authForm, phone: e.target.value})}
                              />
                            </div>
                          )}
                          
                          <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? 'Please wait...' : (authMode === 'login' ? 'Sign In' : 'Create Account')}
                          </Button>
                          
                          <p className="text-center text-sm text-slate-600">
                            {authMode === 'login' ? "Don't have an account?" : "Already have an account?"} 
                            <button
                              type="button"
                              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                              className="ml-1 text-blue-600 hover:underline"
                            >
                              {authMode === 'login' ? 'Sign up' : 'Sign in'}
                            </button>
                          </p>
                        </form>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Booking Page
  if (currentPage === 'booking' && selectedService) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-4">
                <Button variant="ghost" onClick={() => setCurrentPage('services')}>
                  ← Back
                </Button>
                <h1 className="text-xl font-semibold">Book Appointment</h1>
              </div>
              
              <div className="flex items-center space-x-3">
                <span className="text-sm text-slate-700">Welcome, {user.name}</span>
                <Button variant="outline" onClick={handleLogout}>Logout</Button>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Service Details */}
            <Card>
              <CardHeader>
                <CardTitle>{selectedService.name}</CardTitle>
                <CardDescription>{selectedService.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center text-sm text-slate-600">
                    <Clock className="w-4 h-4 mr-2" />
                    Duration: {selectedService.duration} minutes
                  </div>
                  <Badge variant="secondary" className="text-lg px-3 py-1">
                    ${selectedService.price}
                  </Badge>
                </div>
                
                <div className="flex items-center text-sm text-slate-600">
                  <User className="w-4 h-4 mr-2" />
                  Provider: {selectedService.provider_name}
                </div>
                
                {selectedService.requirements && (
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <strong className="text-sm text-blue-900">Requirements:</strong>
                    <p className="text-sm text-blue-800 mt-1">{selectedService.requirements}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Booking Form */}
            <Card>
              <CardHeader>
                <CardTitle>Select Date & Time</CardTitle>
                <CardDescription>Choose your preferred appointment slot</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleBooking} className="space-y-6">
                  <div>
                    <Label htmlFor="date">Date</Label>
                    <Input
                      id="date"
                      type="date"
                      min={getTomorrowDate()}
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        if (e.target.value) {
                          fetchAvailability(selectedService.id, e.target.value);
                        }
                        setSelectedTime('');
                      }}
                      required
                    />
                  </div>

                  {selectedDate && (
                    <div>
                      <Label>Available Time Slots</Label>
                      <div className="grid grid-cols-3 gap-2 mt-2">
                        {availableSlots.map((slot) => (
                          <Button
                            key={slot}
                            type="button"
                            variant={selectedTime === slot ? "default" : "outline"}
                            onClick={() => setSelectedTime(slot)}
                            className="text-sm"
                          >
                            {formatTime(slot)}
                          </Button>
                        ))}
                      </div>
                      {availableSlots.length === 0 && (
                        <p className="text-sm text-slate-500 mt-2">No available slots for this date</p>
                      )}
                    </div>
                  )}

                  <div>
                    <Label htmlFor="notes">Additional Notes (Optional)</Label>
                    <Textarea
                      id="notes"
                      placeholder="Any special requirements or notes..."
                      value={bookingForm.notes}
                      onChange={(e) => setBookingForm({...bookingForm, notes: e.target.value})}
                    />
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={loading || !selectedDate || !selectedTime}
                  >
                    {loading ? 'Booking...' : 'Confirm Appointment'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard Page
  if (currentPage === 'dashboard') {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-4">
                <Button variant="ghost" onClick={() => setCurrentPage('home')}>
                  ← Back
                </Button>
                <h1 className="text-xl font-semibold">My Appointments</h1>
              </div>
              
              <div className="flex items-center space-x-3">
                <span className="text-sm text-slate-700">Welcome, {user.name}</span>
                <Button onClick={() => setCurrentPage('services')}>Book New</Button>
                <Button variant="outline" onClick={handleLogout}>Logout</Button>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {appointments.length === 0 ? (
            <Card className="text-center py-12">
              <CardContent>
                <Calendar className="w-16 h-16 mx-auto text-slate-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">No appointments yet</h3>
                <p className="text-slate-600 mb-6">Book your first appointment to get started</p>
                <Button onClick={() => setCurrentPage('services')}>
                  Browse Services
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {appointments.map((appointment) => (
                <Card key={appointment.id}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-4">
                          <div>
                            <h3 className="font-semibold text-lg">{appointment.service_name}</h3>
                            <p className="text-slate-600">with {appointment.provider_name}</p>
                          </div>
                          
                          <Badge variant={
                            appointment.status === 'confirmed' ? 'default' :
                            appointment.status === 'cancelled' ? 'destructive' : 'secondary'
                          }>
                            {appointment.status}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center space-x-6 mt-3 text-sm text-slate-600">
                          <div className="flex items-center">
                            <Calendar className="w-4 h-4 mr-2" />
                            {formatDate(appointment.date)}
                          </div>
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 mr-2" />
                            {formatTime(appointment.start_time)} - {formatTime(appointment.end_time)}
                          </div>
                        </div>
                        
                        {appointment.notes && (
                          <div className="mt-3 p-3 bg-slate-50 rounded-lg">
                            <p className="text-sm text-slate-700"><strong>Notes:</strong> {appointment.notes}</p>
                          </div>
                        )}
                      </div>
                      
                      {appointment.status === 'confirmed' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleCancelAppointment(appointment.id)}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}

export default App;