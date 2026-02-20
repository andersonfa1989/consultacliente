#!/usr/bin/env python3
"""
Backend API Tests for Localize - Sistema de Consulta de Pessoas
Tests authentication, search functionality, and data persistence
"""

import requests
import sys
import json
from datetime import datetime
import uuid

class LocalizeAPITester:
    def __init__(self):
        # Use the public endpoint from frontend .env
        self.base_url = "https://addresses-1.preview.emergentagent.com/api"
        self.token = None
        self.user_id = None
        self.admin_token = None
        self.test_client_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, status, details=None):
        """Log test results"""
        self.tests_run += 1
        if status:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name}")
            if details:
                print(f"   Details: {details}")
        
        self.test_results.append({
            "name": name,
            "status": "PASS" if status else "FAIL",
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, auth=True):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        headers = {'Content-Type': 'application/json'}
        
        if auth and self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            
            if success:
                try:
                    response_data = response.json()
                except:
                    response_data = {"message": "Non-JSON response"}
                self.log_test(name, True, f"Status: {response.status_code}")
                return True, response_data
            else:
                self.log_test(name, False, f"Expected {expected_status}, got {response.status_code}")
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_health_endpoints(self):
        """Test basic health and status endpoints"""
        print("\n🔍 Testing Health Endpoints...")
        
        # Test root endpoint
        success, _ = self.run_test("Root endpoint", "GET", "", 200, auth=False)
        
        # Test health endpoint
        success, _ = self.run_test("Health check", "GET", "health", 200, auth=False)
        
        return success

    def test_user_registration(self):
        """Test user registration"""
        print("\n🔍 Testing User Registration...")
        
        # Generate unique test user
        timestamp = datetime.now().strftime('%H%M%S%f')
        test_email = f"test{timestamp}@example.com"
        test_password = "TestPass123!"
        test_name = f"Test User {timestamp}"

        success, response = self.run_test(
            "User registration",
            "POST",
            "auth/register",
            200,
            data={
                "name": test_name,
                "email": test_email,
                "password": test_password
            },
            auth=False
        )

        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            print(f"   User created: {test_email}")
            return True, test_email, test_password
        
        return False, None, None

    def test_user_login(self, email, password):
        """Test user login"""
        print("\n🔍 Testing User Login...")
        
        success, response = self.run_test(
            "User login",
            "POST", 
            "auth/login",
            200,
            data={
                "email": email,
                "password": password
            },
            auth=False
        )

        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            return True
        
        return False

    def test_auth_me(self):
        """Test getting current user info"""
        print("\n🔍 Testing User Info...")
        
        if not self.token:
            self.log_test("Get user info", False, "No authentication token")
            return False

        success, response = self.run_test("Get user info", "GET", "auth/me", 200)
        
        if success and 'id' in response:
            return True
        return False

    def test_search_by_cpf(self):
        """Test person search by CPF"""
        print("\n🔍 Testing Search by CPF...")
        
        if not self.token:
            self.log_test("CPF search", False, "No authentication token")
            return False, None

        # Test with a valid CPF format
        test_cpf = "123.456.789-00"
        
        success, response = self.run_test(
            "Search by CPF",
            "POST",
            "search",
            200,
            data={
                "search_type": "cpf",
                "query": test_cpf
            }
        )

        if success and isinstance(response, list) and len(response) > 0:
            person = response[0]
            required_fields = ['cpf', 'nome', 'telefones', 'enderecos']
            
            for field in required_fields:
                if field not in person:
                    self.log_test(f"CPF search - {field} field", False, f"Missing {field}")
                    return False, None
                else:
                    self.log_test(f"CPF search - {field} field", True)
            
            # Verify phone has WhatsApp info
            if person.get('telefones') and len(person['telefones']) > 0:
                phone = person['telefones'][0]
                if 'has_whatsapp' in phone:
                    self.log_test("CPF search - WhatsApp field", True)
                else:
                    self.log_test("CPF search - WhatsApp field", False, "Missing has_whatsapp field")
            
            return True, person
        
        return False, None

    def test_search_by_name(self):
        """Test person search by name"""
        print("\n🔍 Testing Search by Name...")
        
        if not self.token:
            self.log_test("Name search", False, "No authentication token")
            return False, None

        test_name = "João Silva"
        
        success, response = self.run_test(
            "Search by Name",
            "POST",
            "search",
            200,
            data={
                "search_type": "nome",
                "query": test_name
            }
        )

        if success and isinstance(response, list) and len(response) > 0:
            person = response[0]
            self.log_test("Name search - Results returned", True, f"Found {len(response)} results")
            
            # Verify structure
            required_fields = ['cpf', 'nome', 'telefones', 'enderecos', 'historico_profissional']
            for field in required_fields:
                if field in person:
                    self.log_test(f"Name search - {field} field", True)
                else:
                    self.log_test(f"Name search - {field} field", False, f"Missing {field}")
            
            return True, person
        
        return False, None

    def test_search_history(self):
        """Test search history retrieval"""
        print("\n🔍 Testing Search History...")
        
        if not self.token:
            self.log_test("Search history", False, "No authentication token")
            return False

        success, response = self.run_test("Get search history", "GET", "search/history?limit=10", 200)
        
        if success and isinstance(response, list):
            self.log_test("Search history - Response format", True)
            
            if len(response) > 0:
                history_item = response[0]
                required_fields = ['id', 'search_type', 'query', 'timestamp']
                
                for field in required_fields:
                    if field in history_item:
                        self.log_test(f"History item - {field} field", True)
                    else:
                        self.log_test(f"History item - {field} field", False, f"Missing {field}")
            
            return True
        
        return False

    def test_search_stats(self):
        """Test search statistics"""
        print("\n🔍 Testing Search Statistics...")
        
        if not self.token:
            self.log_test("Search stats", False, "No authentication token")
            return False

        success, response = self.run_test("Get search stats", "GET", "search/stats", 200)
        
        if success and isinstance(response, dict):
            required_fields = ['total_searches', 'total_results', 'cpf_searches', 'name_searches']
            
            for field in required_fields:
                if field in response:
                    self.log_test(f"Stats - {field} field", True)
                else:
                    self.log_test(f"Stats - {field} field", False, f"Missing {field}")
            
            return True
        
        return False

    def test_invalid_search(self):
        """Test search with invalid data"""
        print("\n🔍 Testing Invalid Search Handling...")
        
        if not self.token:
            self.log_test("Invalid search", False, "No authentication token")
            return

        # Test invalid CPF format
        success, _ = self.run_test(
            "Invalid CPF format",
            "POST",
            "search",
            200,  # Should still return results for mock data
            data={
                "search_type": "cpf",
                "query": "invalid-cpf"
            }
        )

        # Test empty search
        success, _ = self.run_test(
            "Empty search query",
            "POST",
            "search",
            200,  # Should still return results for mock data
            data={
                "search_type": "nome",
                "query": ""
            }
        )

    def test_unauthenticated_access(self):
        """Test endpoints without authentication"""
        print("\n🔍 Testing Authentication Protection...")
        
        # Temporarily remove token
        old_token = self.token
        self.token = None
        
        # Test protected endpoints
        success, _ = self.run_test("Protected search endpoint", "POST", "search", 401, 
                                 data={"search_type": "cpf", "query": "123.456.789-00"}, auth=False)
        
        success, _ = self.run_test("Protected history endpoint", "GET", "search/history", 401, auth=False)
        
        success, _ = self.run_test("Protected stats endpoint", "GET", "search/stats", 401, auth=False)
        
        # Restore token
        self.token = old_token

    def run_all_tests(self):
        """Run comprehensive backend tests"""
        print("=" * 60)
        print("🚀 STARTING LOCALIZE BACKEND API TESTS")
        print("=" * 60)
        
        # Test health endpoints
        if not self.test_health_endpoints():
            print("❌ Health checks failed - stopping tests")
            return False
        
        # Test authentication flow
        email, password = None, None
        if self.test_user_registration()[0]:
            email = self.test_user_registration()[1]
            password = self.test_user_registration()[2]
        
        if not email:
            print("❌ Registration failed - stopping tests")
            return False
        
        # Test login with created user
        if not self.test_user_login(email, password):
            print("❌ Login failed - stopping tests")
            return False
        
        # Test user info endpoint
        if not self.test_auth_me():
            print("❌ User info failed")
            
        # Test search functionality
        cpf_success, cpf_result = self.test_search_by_cpf()
        name_success, name_result = self.test_search_by_name()
        
        if not cpf_success and not name_success:
            print("❌ Both search methods failed")
            return False
        
        # Test history and stats (only if searches worked)
        if cpf_success or name_success:
            self.test_search_history()
            self.test_search_stats()
        
        # Test error handling
        self.test_invalid_search()
        self.test_unauthenticated_access()
        
        # Print final results
        print("\n" + "=" * 60)
        print("📊 BACKEND TEST SUMMARY")
        print("=" * 60)
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return True
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} test(s) failed")
            return False

def main():
    """Run backend tests"""
    tester = LocalizeAPITester()
    success = tester.run_all_tests()
    
    # Save test results
    test_data = {
        "timestamp": datetime.now().isoformat(),
        "total_tests": tester.tests_run,
        "passed_tests": tester.tests_passed,
        "success_rate": f"{(tester.tests_passed/tester.tests_run)*100:.1f}%",
        "results": tester.test_results
    }
    
    try:
        with open('/app/backend_test_results.json', 'w') as f:
            json.dump(test_data, f, indent=2)
        print(f"\n📄 Results saved to: /app/backend_test_results.json")
    except Exception as e:
        print(f"Failed to save results: {e}")
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())