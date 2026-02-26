import requests
import sys
import json
from datetime import datetime
import uuid

class MedRemindAPITester:
    def __init__(self, base_url="https://patient-pills.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.patient_id = None
        self.results = []

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            
            success = response.status_code == expected_status
            result = {
                "test": name,
                "method": method,
                "endpoint": endpoint,
                "expected_status": expected_status,
                "actual_status": response.status_code,
                "success": success,
                "response_data": None
            }
            
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    result["response_data"] = response.json()
                except:
                    result["response_data"] = response.text[:200]
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                    result["error"] = error_data
                except:
                    print(f"   Raw error: {response.text[:200]}")
                    result["error"] = response.text[:200]
            
            self.results.append(result)
            return success, response.json() if success and response.text else {}

        except Exception as e:
            print(f"❌ Failed - Connection Error: {str(e)}")
            result = {
                "test": name,
                "method": method, 
                "endpoint": endpoint,
                "expected_status": expected_status,
                "actual_status": "CONNECTION_ERROR",
                "success": False,
                "error": str(e)
            }
            self.results.append(result)
            return False, {}

    def test_root_endpoint(self):
        """Test API root endpoint"""
        success, response = self.run_test(
            "API Root",
            "GET", 
            "/",
            200
        )
        return success
    
    def test_dashboard_stats(self):
        """Test dashboard statistics endpoint"""
        success, response = self.run_test(
            "Dashboard Stats",
            "GET",
            "/stats", 
            200
        )
        if success:
            required_fields = ["total_patients", "wa_sent_today", "low_medicine_count", "expired_count"]
            for field in required_fields:
                if field not in response:
                    print(f"   ⚠️  Missing field in stats: {field}")
                    return False
        return success

    def test_create_patient(self):
        """Test patient creation"""
        test_patient = {
            "name": f"Test Patient {uuid.uuid4().hex[:8]}",
            "phone": "+919876543210",
            "age": 45,
            "gender": "Male", 
            "doctor": "Dr. Test",
            "prescription_date": "2024-01-15",
            "reminder_time": "09:00",
            "medicines": [
                {
                    "name": "Metformin 500mg",
                    "dose": "1 tablet",
                    "frequency": "Twice daily",
                    "days": 30,
                    "timing": "After food"
                },
                {
                    "name": "Aspirin 75mg", 
                    "dose": "1 tablet",
                    "frequency": "Once daily",
                    "days": 25,
                    "timing": "Before food"
                }
            ]
        }
        
        success, response = self.run_test(
            "Create Patient",
            "POST",
            "/patients",
            200,
            data=test_patient
        )
        
        if success and response.get("id"):
            self.patient_id = response["id"]
            print(f"   Created patient ID: {self.patient_id}")
        
        return success

    def test_get_all_patients(self):
        """Test getting all patients"""
        success, response = self.run_test(
            "Get All Patients", 
            "GET",
            "/patients",
            200
        )
        
        if success:
            patients = response if isinstance(response, list) else []
            print(f"   Found {len(patients)} patients")
            
        return success

    def test_get_patient_by_id(self):
        """Test getting specific patient"""
        if not self.patient_id:
            print("❌ Skipped - No patient ID available")
            return False
            
        success, response = self.run_test(
            "Get Patient by ID",
            "GET", 
            f"/patients/{self.patient_id}",
            200
        )
        
        if success:
            print(f"   Retrieved patient: {response.get('name', 'Unknown')}")
            
        return success

    def test_update_patient(self):
        """Test updating patient"""
        if not self.patient_id:
            print("❌ Skipped - No patient ID available")
            return False
            
        update_data = {
            "age": 46,
            "doctor": "Dr. Updated"
        }
        
        success, response = self.run_test(
            "Update Patient",
            "PUT",
            f"/patients/{self.patient_id}",
            200,
            data=update_data
        )
        
        return success

    def test_decrement_medicine_days(self):
        """Test decrementing medicine days"""
        if not self.patient_id:
            print("❌ Skipped - No patient ID available")
            return False
            
        success, response = self.run_test(
            "Decrement Medicine Days",
            "POST",
            f"/patients/{self.patient_id}/decrement-days",
            200
        )
        
        return success

    def test_reminder_history(self):
        """Test reminder history operations"""
        # First create history record
        if not self.patient_id:
            print("❌ Skipped history creation - No patient ID available")
            return False
            
        history_data = {
            "patient_id": self.patient_id,
            "patient_name": "Test Patient",
            "phone": "+919876543210", 
            "medicines_sent": "Metformin 500mg, Aspirin 75mg",
            "status": "Sent"
        }
        
        success1, response1 = self.run_test(
            "Create History Record",
            "POST",
            "/history", 
            200,
            data=history_data
        )
        
        # Then get all history
        success2, response2 = self.run_test(
            "Get History Records",
            "GET",
            "/history",
            200
        )
        
        if success2:
            history = response2 if isinstance(response2, list) else []
            print(f"   Found {len(history)} history records")
            
        return success1 and success2

    def test_settings(self):
        """Test settings operations"""
        # Get current settings
        success1, response1 = self.run_test(
            "Get Settings",
            "GET", 
            "/settings",
            200
        )
        
        # Update settings
        new_settings = {
            "whatsapp_api_key": "test_key_123",
            "whatsapp_phone_id": "+919876543210",
            "default_reminder_time": "10:00",
            "low_days_alert": 5,
            "message_template": "Test template with {name} and {medicine_list}"
        }
        
        success2, response2 = self.run_test(
            "Update Settings",
            "PUT",
            "/settings",
            200,
            data=new_settings
        )
        
        return success1 and success2

    def test_delete_patient(self):
        """Test deleting patient (cleanup)"""
        if not self.patient_id:
            print("❌ Skipped - No patient ID available") 
            return False
            
        success, response = self.run_test(
            "Delete Patient",
            "DELETE",
            f"/patients/{self.patient_id}",
            200
        )
        
        return success

    def run_all_tests(self):
        """Run complete test suite"""
        print("🧪 Starting MedRemind Pro API Tests")
        print("=" * 50)
        
        # Core API tests
        tests = [
            ("Root Endpoint", self.test_root_endpoint),
            ("Dashboard Stats", self.test_dashboard_stats),
            ("Create Patient", self.test_create_patient),
            ("Get All Patients", self.test_get_all_patients),
            ("Get Patient by ID", self.test_get_patient_by_id),
            ("Update Patient", self.test_update_patient),
            ("Decrement Medicine Days", self.test_decrement_medicine_days),
            ("Reminder History", self.test_reminder_history),
            ("Settings", self.test_settings),
            ("Delete Patient", self.test_delete_patient),
        ]
        
        failed_tests = []
        
        for test_name, test_func in tests:
            print(f"\n{'=' * 30}")
            print(f"Running: {test_name}")
            
            try:
                if not test_func():
                    failed_tests.append(test_name)
            except Exception as e:
                print(f"❌ Test crashed: {str(e)}")
                failed_tests.append(test_name)
        
        # Print final results
        print(f"\n{'=' * 50}")
        print(f"📊 Test Results Summary")
        print(f"{'=' * 50}")
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if failed_tests:
            print(f"\n❌ Failed Tests:")
            for test in failed_tests:
                print(f"  - {test}")
        
        # Save detailed results
        results_file = f"/tmp/backend_test_results_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        with open(results_file, 'w') as f:
            json.dump({
                "timestamp": datetime.now().isoformat(),
                "summary": {
                    "total_tests": self.tests_run,
                    "passed": self.tests_passed,
                    "failed": self.tests_run - self.tests_passed,
                    "success_rate": (self.tests_passed/self.tests_run*100) if self.tests_run > 0 else 0
                },
                "failed_tests": failed_tests,
                "detailed_results": self.results
            }, f, indent=2)
        print(f"\nDetailed results saved to: {results_file}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = MedRemindAPITester()
    
    # Run tests
    all_passed = tester.run_all_tests()
    
    # Exit code
    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())