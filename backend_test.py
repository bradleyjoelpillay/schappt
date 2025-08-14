import requests
import sys
import json
from datetime import datetime, timedelta

class AppointmentBookingAPITester:
    def __init__(self, base_url="https://book-buddy-4.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.categories = []
        self.services = []
        self.appointments = []

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 500:
                        print(f"   Response: {response_data}")
                    elif isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    return success, response_data
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health endpoint"""
        success, response = self.run_test(
            "Health Check",
            "GET",
            "api/health",
            200
        )
        return success

    def test_get_categories(self):
        """Test categories endpoint"""
        success, response = self.run_test(
            "Get Categories",
            "GET", 
            "api/categories",
            200
        )
        if success and isinstance(response, list):
            self.categories = response
            print(f"   Found {len(self.categories)} categories")
            expected_categories = ["Healthcare", "Business Services", "Beauty & Wellness"]
            found_categories = [cat.get('name') for cat in self.categories]
            for expected in expected_categories:
                if expected in found_categories:
                    print(f"   ✅ Found expected category: {expected}")
                else:
                    print(f"   ❌ Missing expected category: {expected}")
        return success

    def test_get_services(self):
        """Test services endpoint"""
        success, response = self.run_test(
            "Get All Services",
            "GET",
            "api/services", 
            200
        )
        if success and isinstance(response, list):
            self.services = response
            print(f"   Found {len(self.services)} services")
        return success

    def test_get_services_by_category(self):
        """Test services filtered by category"""
        if not self.categories:
            print("❌ No categories available for filtering test")
            return False
            
        category_id = self.categories[0]['id']
        success, response = self.run_test(
            f"Get Services by Category",
            "GET",
            f"api/services?category_id={category_id}",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} services for category")
        return success

    def test_register_user(self):
        """Test user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        user_data = {
            "name": "John Doe",
            "email": f"john.test.{timestamp}@test.com",
            "password": "password123",
            "phone": "1234567890"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "api/auth/register",
            200,
            data=user_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   ✅ User registered with ID: {self.user_id}")
        return success

    def test_login_user(self):
        """Test user login with existing user"""
        # First register a user for login test
        timestamp = datetime.now().strftime('%H%M%S')
        register_data = {
            "name": "Jane Doe",
            "email": f"jane.test.{timestamp}@test.com", 
            "password": "password123",
            "phone": "0987654321"
        }
        
        # Register user
        reg_success, reg_response = self.run_test(
            "Register User for Login Test",
            "POST",
            "api/auth/register",
            200,
            data=register_data
        )
        
        if not reg_success:
            return False
            
        # Now test login
        login_data = {
            "email": register_data["email"],
            "password": register_data["password"]
        }
        
        success, response = self.run_test(
            "User Login",
            "POST", 
            "api/auth/login",
            200,
            data=login_data
        )
        
        if success and 'token' in response:
            # Update token for subsequent tests
            self.token = response['token']
            self.user_id = response['user']['id']
            print(f"   ✅ User logged in with ID: {self.user_id}")
        return success

    def test_get_service_details(self):
        """Test getting individual service details"""
        if not self.services:
            print("❌ No services available for detail test")
            return False
            
        service_id = self.services[0]['id']
        success, response = self.run_test(
            "Get Service Details",
            "GET",
            f"api/services/{service_id}",
            200
        )
        return success

    def test_get_availability(self):
        """Test getting availability for a service"""
        if not self.services:
            print("❌ No services available for availability test")
            return False
            
        service_id = self.services[0]['id']
        tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
        
        success, response = self.run_test(
            "Get Service Availability",
            "GET",
            f"api/appointments/availability/{service_id}?date={tomorrow}",
            200
        )
        
        if success and 'available_slots' in response:
            slots = response['available_slots']
            print(f"   Found {len(slots)} available slots")
        return success

    def test_create_appointment(self):
        """Test creating an appointment"""
        if not self.services or not self.token:
            print("❌ No services or token available for appointment test")
            return False
            
        service_id = self.services[0]['id']
        tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
        
        appointment_data = {
            "service_id": service_id,
            "appointment_date": tomorrow,
            "start_time": "10:00",
            "notes": "Test appointment booking",
            "client_info": {"test": "data"}
        }
        
        success, response = self.run_test(
            "Create Appointment",
            "POST",
            "api/appointments",
            200,
            data=appointment_data
        )
        
        if success and 'id' in response:
            appointment_id = response['id']
            self.appointments.append(appointment_id)
            print(f"   ✅ Appointment created with ID: {appointment_id}")
        return success

    def test_get_user_appointments(self):
        """Test getting user's appointments"""
        if not self.token:
            print("❌ No token available for appointments test")
            return False
            
        success, response = self.run_test(
            "Get User Appointments",
            "GET",
            "api/appointments",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} appointments")
        return success

    def test_cancel_appointment(self):
        """Test cancelling an appointment"""
        if not self.appointments or not self.token:
            print("❌ No appointments or token available for cancel test")
            return False
            
        appointment_id = self.appointments[0]
        success, response = self.run_test(
            "Cancel Appointment",
            "PUT",
            f"api/appointments/{appointment_id}/cancel",
            200
        )
        return success

    def test_invalid_endpoints(self):
        """Test error handling with invalid requests"""
        print("\n🔍 Testing Error Handling...")
        
        # Test invalid login
        invalid_login = {
            "email": "nonexistent@test.com",
            "password": "wrongpassword"
        }
        
        success, _ = self.run_test(
            "Invalid Login",
            "POST",
            "api/auth/login",
            401,
            data=invalid_login
        )
        
        # Test duplicate registration
        if self.token:
            # Try to register with same email again
            duplicate_data = {
                "name": "Duplicate User",
                "email": "john.test.123456@test.com",  # Use a likely existing email
                "password": "password123"
            }
            
            duplicate_success, _ = self.run_test(
                "Duplicate Registration",
                "POST", 
                "api/auth/register",
                400,
                data=duplicate_data
            )
            
            return success and duplicate_success
        
        return success

def main():
    print("🚀 Starting Appointment Booking API Tests")
    print("=" * 50)
    
    tester = AppointmentBookingAPITester()
    
    # Run all tests in sequence
    test_results = []
    
    # Basic endpoint tests
    test_results.append(tester.test_health_check())
    test_results.append(tester.test_get_categories())
    test_results.append(tester.test_get_services())
    test_results.append(tester.test_get_services_by_category())
    
    # Authentication tests
    test_results.append(tester.test_register_user())
    test_results.append(tester.test_login_user())
    
    # Service detail tests
    test_results.append(tester.test_get_service_details())
    test_results.append(tester.test_get_availability())
    
    # Appointment flow tests
    test_results.append(tester.test_create_appointment())
    test_results.append(tester.test_get_user_appointments())
    test_results.append(tester.test_cancel_appointment())
    
    # Error handling tests
    test_results.append(tester.test_invalid_endpoints())
    
    # Print final results
    print("\n" + "=" * 50)
    print("📊 TEST RESULTS SUMMARY")
    print("=" * 50)
    print(f"Total Tests Run: {tester.tests_run}")
    print(f"Tests Passed: {tester.tests_passed}")
    print(f"Tests Failed: {tester.tests_run - tester.tests_passed}")
    print(f"Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("\n🎉 ALL TESTS PASSED! Backend API is working correctly.")
        return 0
    else:
        print(f"\n⚠️  {tester.tests_run - tester.tests_passed} tests failed. Please check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())