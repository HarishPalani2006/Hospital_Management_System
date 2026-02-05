import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Check, X, AlertTriangle } from 'lucide-react';

const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
};

const validateEmail = async (email) => {
  if (!email) return { valid: false, message: 'Email is required' };

  // Basic email format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, message: 'Please enter a valid email address' };
  }

  // Check for common typos
  const commonTypos = {
    'gamil.com': 'gmail.com',
    'gmal.com': 'gmail.com',
    'yaho.com': 'yahoo.com',
    'yaho.co': 'yahoo.com',
    'outlok.com': 'outlook.com',
    'hotmail.co': 'hotmail.com'
  };

  const [, domain] = email.split('@');
  const suggestedDomain = commonTypos[domain];
  if (suggestedDomain) {
    const suggestedEmail = email.replace(domain, suggestedDomain);
    return {
      valid: false,
      message: 'Did you mean?',
      suggestion: suggestedEmail
    };
  }

  // Check for disposable emails (simplified example)
  const disposableDomains = ['tempmail.com', 'mailinator.com', 'guerrillamail.com'];
  if (disposableDomains.some(d => email.endsWith(`@${d}`))) {
    return {
      valid: false,
      message: 'Please use a permanent email address'
    };
  }

  // Check for role-based accounts
  const roleAccounts = ['admin', 'support', 'info', 'contact', 'help'];
  const [localPart] = email.split('@');
  if (roleAccounts.includes(localPart.toLowerCase())) {
    return {
      valid: true,
      message: 'Consider using a personal email address',
      warning: true
    };
  }

  // Simulate domain check
  try {
    // In a real app, you would make an API call here
    // const response = await fetch(`/api/validate-email?email=${encodeURIComponent(email)}`);
    // return await response.json();

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // Mock response - in real app, this would come from your backend
    return {
      valid: true,
      message: '✓ Email is available'
    };
  } catch (error) {
    console.error('Email validation error:', error);
    return {
      valid: false,
      message: 'Unable to validate email. Please try again.'
    };
  }
};

const SignUp = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailStatus, setEmailStatus] = useState({
    loading: false,
    valid: null,
    message: '',
    suggestion: null,
    warning: false
  });

  const debouncedEmail = useDebounce(formData.email, 500);

  const validateEmailField = useCallback(async (email) => {
    if (!email) {
      setEmailStatus({ loading: false, valid: null, message: '', suggestion: null, warning: false });
      return;
    }

    setEmailStatus(prev => ({ ...prev, loading: true, message: '' }));
    try {
      const result = await validateEmail(email);
      setEmailStatus({
        loading: false,
        valid: result.valid,
        message: result.message,
        suggestion: result.suggestion || null,
        warning: result.warning || false
      });
    } catch (error) {
      console.error('Email validation error:', error);
      setEmailStatus({
        loading: false,
        valid: false,
        message: 'Error validating email',
        suggestion: null,
        warning: false
      });
    }
  }, []);

  useEffect(() => {
    validateEmailField(debouncedEmail);
  }, [debouncedEmail, validateEmailField]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    // Clear email status when user starts typing again
    if (name === 'email') {
      setEmailStatus(prev => ({ ...prev, message: '' }));
    }
  };

  const validateForm = () => {
    let newErrors = {};
    if (!formData.firstName) newErrors.firstName = "First name is required";
    if (!formData.lastName) newErrors.lastName = "Last name is required";

    // Email validation
    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (emailStatus.loading) {
      newErrors.email = "Validating email...";
    } else if (!emailStatus.valid && !emailStatus.warning) {
      newErrors.email = emailStatus.message || "Please enter a valid email";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0 && (emailStatus.valid || emailStatus.warning);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validateForm() && (emailStatus.valid || emailStatus.warning)) {
      try {
        const response = await fetch('http://localhost:5000/api/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            password: formData.password,
            role: 'patient',
          }),
        });

        if (response.ok) {
          navigate('/login');
        } else {
          const errorData = await response.json();
          setErrors({ ...errors, submit: errorData.error || 'Signup failed' });
        }
      } catch (error) {
        setErrors({ ...errors, submit: 'An error occurred. Please try again.' });
      }
    }
  };

  const getEmailStatusIcon = () => {
    if (emailStatus.loading) {
      return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
    }
    if (emailStatus.valid) {
      return emailStatus.warning
        ? <AlertTriangle className="h-4 w-4 text-yellow-500" />
        : <Check className="h-4 w-4 text-green-500" />;
    }
    if (emailStatus.message && !emailStatus.valid) {
      return <X className="h-4 w-4 text-red-500" />;
    }
    return null;
  };

  const getEmailStatusClass = () => {
    if (emailStatus.loading) return 'text-blue-600';
    if (emailStatus.valid) {
      return emailStatus.warning ? 'text-yellow-600' : 'text-green-600';
    }
    if (emailStatus.message && !emailStatus.valid) return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="container mx-auto bg-blue-50 min-h-screen flex items-center justify-center max-w-full">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg">
        <div className="bg-blue-600 text-white rounded-t-lg p-6">
          <h2 className="text-2xl font-bold text-center">Sign Up as a Patient</h2>
          <p className="text-center text-blue-100">Create your account to access health services</p>
        </div>
        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-blue-800 text-left">First Name</label>
                <input
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md border-blue-200 shadow-sm focus:border-blue-400 focus:ring focus:ring-blue-400 focus:ring-opacity-50 pl-1"
                  required
                />
                {errors.firstName && <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>}
              </div>
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-blue-800 text-left">Last Name</label>
                <input
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md border-blue-200 shadow-sm focus:border-blue-400 focus:ring focus:ring-blue-400 focus:ring-opacity-50 pl-1"
                  required
                />
                {errors.lastName && <p className="text-red-500 text-xs mt-1">{errors.lastName}</p>}
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center">
                <label htmlFor="email" className="block text-sm font-medium text-blue-800 text-left">
                  Email
                </label>
                {emailStatus.message && (
                  <span className={`text-xs flex items-center ${getEmailStatusClass()}`}>
                    {getEmailStatusIcon()}
                    <span className="ml-1">{emailStatus.message}</span>
                  </span>
                )}
              </div>
              <div className="mt-1 relative">
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`block w-full rounded-md border-blue-200 shadow-sm focus:ring-2 focus:ring-opacity-50 pl-1 pr-8 ${emailStatus.valid && !emailStatus.warning
                      ? 'border-green-300 focus:border-green-400 focus:ring-green-200'
                      : emailStatus.warning
                        ? 'border-yellow-300 focus:border-yellow-400 focus:ring-yellow-200'
                        : errors.email
                          ? 'border-red-300 focus:border-red-400 focus:ring-red-200'
                          : 'border-gray-300 focus:border-blue-400 focus:ring-blue-200'
                    }`}
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  {getEmailStatusIcon()}
                </div>
              </div>
              {emailStatus.suggestion && (
                <p className="mt-1 text-xs text-blue-600">
                  Did you mean?{' '}
                  <button
                    type="button"
                    className="underline hover:text-blue-800"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, email: emailStatus.suggestion }));
                      setEmailStatus(prev => ({ ...prev, suggestion: null }));
                    }}
                  >
                    {emailStatus.suggestion}
                  </button>
                </p>
              )}
              {errors.email && !emailStatus.message && (
                <p className="text-red-500 text-xs mt-1">{errors.email}</p>
              )}
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-blue-800 text-left">Password</label>
              <div className="flex items-center">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md border-blue-200 shadow-sm focus:border-blue-400 focus:ring focus:ring-blue-400 focus:ring-opacity-50 pl-1"
                  required
                />
                <button
                  type="button"
                  className="ml-2 text-blue-600 hover:text-blue-800 focus:outline-none focus:shadow-outline"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            </div>
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-blue-800 text-left">Confirm Password</label>
              <div className="flex items-center">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md border-blue-200 shadow-sm focus:border-blue-400 focus:ring focus:ring-blue-400 focus:ring-opacity-50 pl-1"
                  required
                />
                <button
                  type="button"
                  className="ml-2 text-blue-600 hover:text-blue-800 focus:outline-none focus:shadow-outline"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>}
            </div>
            <button
              type="submit"
              disabled={!emailStatus.valid && !emailStatus.warning || emailStatus.loading}
              className={`w-full font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline ${(emailStatus.valid || emailStatus.warning) && !emailStatus.loading
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-blue-300 text-white cursor-not-allowed'
                }`}
            >
              {emailStatus.loading ? 'Validating...' : 'Create Account'}
            </button>
          </form>
        </div>
        <div className="bg-blue-50 px-6 py-4 rounded-b-lg">
          <p className="text-sm text-blue-600 text-center">
            Already have an account?{" "}
            <button onClick={() => navigate('/login')} className="text-blue-600 font-semibold hover:underline">
              Log in
            </button>
          </p>
          {errors.submit && <p className="text-red-500 text-xs mt-1">{errors.submit}</p>}
        </div>
      </div>
    </div>
  );
};

export default SignUp;