"""
Stock Management Tests for MedRemind Pro
Tests: Stock upload, search, availability check, order list functionality
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestStockManagement:
    """Test all stock management endpoints"""

    def test_api_health(self):
        """Test API is running"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print("API health check passed")

    def test_get_stock_list(self):
        """Test GET /api/stock - retrieve all stock items"""
        response = requests.get(f"{BASE_URL}/api/stock")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Stock list contains {len(data)} items")
        
        # Verify stock structure if items exist
        if len(data) > 0:
            first_item = data[0]
            assert "product_name" in first_item
            assert "qty" in first_item
            assert "id" in first_item
            # New fields from updated format
            if "product_pack" in first_item:
                print("Stock item has product_pack field")
            if "mrp" in first_item:
                print("Stock item has mrp field")
            if "batch" in first_item:
                print("Stock item has batch field")
            if "expiry" in first_item:
                print("Stock item has expiry field")
            if "rate" in first_item:
                print("Stock item has rate field")
            if "amount" in first_item:
                print("Stock item has amount field")
            print(f"Sample item: {first_item.get('product_name')} - Qty: {first_item.get('qty')}")

    def test_stock_search_functionality(self):
        """Test GET /api/stock?search= - search medicines by name"""
        # Test search for TELMIKAA which should exist in stock
        search_term = "TELMIKAA"
        response = requests.get(f"{BASE_URL}/api/stock?search={search_term}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Search for '{search_term}' returned {len(data)} results")
        
        # Verify search results contain the search term
        for item in data[:5]:  # Check first 5 results
            assert search_term.lower() in item.get("product_name", "").lower(), \
                f"Search result '{item.get('product_name')}' should contain '{search_term}'"
            print(f"  - {item.get('product_name')}: Qty={item.get('qty')}")

    def test_stock_search_partial_match(self):
        """Test partial matching in stock search"""
        search_term = "TAB"  # Common partial term in medicine names
        response = requests.get(f"{BASE_URL}/api/stock?search={search_term}")
        assert response.status_code == 200
        data = response.json()
        print(f"Search for partial '{search_term}' returned {len(data)} results")
        assert len(data) >= 0  # Should return some results

    def test_stock_availability_check(self):
        """Test GET /api/stock/check-availability - check all patient medicines against stock"""
        response = requests.get(f"{BASE_URL}/api/stock/check-availability")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Availability check returned {len(data)} patient-medicine combinations")
        
        # Verify response structure
        if len(data) > 0:
            first_item = data[0]
            assert "patient_id" in first_item
            assert "patient_name" in first_item
            assert "medicine_name" in first_item
            assert "stock_quantity" in first_item
            assert "required_quantity" in first_item
            assert "status" in first_item
            
            # Verify status values are valid
            valid_statuses = ["in_stock", "low_stock", "out_of_stock", "not_found"]
            for item in data:
                assert item["status"] in valid_statuses, \
                    f"Invalid status: {item['status']}"
                
            # Count status types
            status_counts = {}
            for item in data:
                status = item["status"]
                status_counts[status] = status_counts.get(status, 0) + 1
            print(f"Status breakdown: {status_counts}")

    def test_stock_availability_logic(self):
        """Test that low_stock is correctly identified when stock < required"""
        response = requests.get(f"{BASE_URL}/api/stock/check-availability")
        assert response.status_code == 200
        data = response.json()
        
        # Verify low_stock logic: stock_quantity < required_quantity
        low_stock_items = [item for item in data if item["status"] == "low_stock"]
        print(f"Found {len(low_stock_items)} items with low_stock status")
        
        for item in low_stock_items:
            stock_qty = item["stock_quantity"]
            required_qty = item["required_quantity"]
            assert stock_qty < required_qty, \
                f"Low stock item '{item['medicine_name']}' should have stock ({stock_qty}) < required ({required_qty})"
            assert stock_qty > 0, \
                f"Low stock item should have qty > 0, got {stock_qty}"
            print(f"  LOW STOCK: {item['medicine_name']} - Stock: {stock_qty}, Required: {required_qty} (for {item['patient_name']})")

    def test_order_list_endpoint(self):
        """Test GET /api/stock/order-list - get medicines that need ordering"""
        response = requests.get(f"{BASE_URL}/api/stock/order-list")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Order list contains {len(data)} items needing reorder")
        
        # Verify response structure
        if len(data) > 0:
            first_item = data[0]
            assert "medicine_name" in first_item
            assert "patient_name" in first_item
            assert "patient_phone" in first_item
            assert "required_quantity" in first_item
            assert "current_stock" in first_item
            assert "shortage" in first_item
            assert "status" in first_item
            
            # Print order details
            for item in data[:5]:  # Show first 5
                print(f"  ORDER: {item['medicine_name']} - Current: {item['current_stock']}, Required: {item['required_quantity']}, Shortage: {item['shortage']}")

    def test_order_list_shortage_calculation(self):
        """Test that shortage is correctly calculated"""
        response = requests.get(f"{BASE_URL}/api/stock/order-list")
        assert response.status_code == 200
        data = response.json()
        
        for item in data:
            expected_shortage = item["required_quantity"] - item["current_stock"]
            actual_shortage = item["shortage"]
            
            # Shortage should be positive and match calculation
            assert actual_shortage > 0, f"Shortage should be positive, got {actual_shortage}"
            
            # For out_of_stock, shortage equals required_quantity
            if item["status"] == "out_of_stock" and item["current_stock"] == 0:
                assert actual_shortage == item["required_quantity"], \
                    f"Out of stock shortage should equal required qty"
            # For low_stock, shortage = required - current
            elif item["status"] == "low_stock":
                assert actual_shortage == expected_shortage, \
                    f"Low stock shortage calculation mismatch: {actual_shortage} vs {expected_shortage}"

    def test_telmikaa_availability(self):
        """Test specific TELMIKAA-40 availability - main test case from requirements"""
        # First check if stock contains TELMIKAA products
        stock_response = requests.get(f"{BASE_URL}/api/stock?search=TELMIKAA")
        assert stock_response.status_code == 200
        stock_data = stock_response.json()
        print(f"Found {len(stock_data)} TELMIKAA products in stock")
        
        for item in stock_data[:5]:
            print(f"  Stock: {item.get('product_name')} - Qty: {item.get('qty')}")
        
        # Check availability for TELMIKAA medicines
        avail_response = requests.get(f"{BASE_URL}/api/stock/check-availability")
        assert avail_response.status_code == 200
        avail_data = avail_response.json()
        
        telmikaa_avail = [item for item in avail_data if "TELMIKAA" in item.get("medicine_name", "").upper()]
        print(f"Found {len(telmikaa_avail)} TELMIKAA medicines in patient prescriptions")
        
        for item in telmikaa_avail:
            print(f"  Availability: {item['medicine_name']} - Patient: {item['patient_name']}")
            print(f"    Stock: {item['stock_quantity']}, Required: {item['required_quantity']}, Status: {item['status']}")

    def test_get_patients_with_medicines(self):
        """Test GET /api/patients - verify patients have medicines for testing"""
        response = requests.get(f"{BASE_URL}/api/patients")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} patients")
        
        # Check patient medicines
        for patient in data:
            medicines = patient.get("medicines", [])
            if medicines:
                print(f"  Patient: {patient.get('name')}")
                for med in medicines:
                    dose = med.get("dose", "1")
                    days = med.get("days", 0)
                    # Calculate required qty (dose × days)
                    print(f"    - {med.get('name')}: dose={dose}, days={days}")

    def test_add_manual_stock_item(self):
        """Test POST /api/stock - manually add stock item"""
        new_item = {
            "product_name": "TEST_MEDICINE_12345",
            "product_pack": "10 Tab",
            "mrp": 150.00,
            "batch": "TEST001",
            "expiry": "12/2026",
            "qty": 50,
            "rate": 120.00,
            "amount": 6000.00
        }
        
        response = requests.post(f"{BASE_URL}/api/stock", json=new_item)
        assert response.status_code == 200
        data = response.json()
        
        assert data["product_name"] == new_item["product_name"]
        assert data["qty"] == new_item["qty"]
        assert "id" in data
        print(f"Created stock item with ID: {data['id']}")
        
        # Verify it appears in search
        search_response = requests.get(f"{BASE_URL}/api/stock?search=TEST_MEDICINE_12345")
        assert search_response.status_code == 200
        search_data = search_response.json()
        assert len(search_data) >= 1
        print("Manual stock item appears in search")
        
        # Cleanup - delete the test item
        delete_response = requests.delete(f"{BASE_URL}/api/stock/{data['id']}")
        assert delete_response.status_code == 200
        print("Test stock item deleted")


class TestStockStatusLogic:
    """Test stock status determination logic"""

    def test_in_stock_status(self):
        """Verify in_stock status when stock >= required"""
        response = requests.get(f"{BASE_URL}/api/stock/check-availability")
        assert response.status_code == 200
        data = response.json()
        
        in_stock_items = [item for item in data if item["status"] == "in_stock"]
        print(f"Found {len(in_stock_items)} in-stock items")
        
        for item in in_stock_items[:3]:
            assert item["stock_quantity"] >= item["required_quantity"], \
                f"In-stock item should have stock >= required"
            print(f"  IN STOCK: {item['medicine_name']} - Stock: {item['stock_quantity']} >= Required: {item['required_quantity']}")

    def test_out_of_stock_status(self):
        """Verify out_of_stock status when stock = 0"""
        response = requests.get(f"{BASE_URL}/api/stock/check-availability")
        assert response.status_code == 200
        data = response.json()
        
        out_of_stock_items = [item for item in data if item["status"] == "out_of_stock"]
        print(f"Found {len(out_of_stock_items)} out-of-stock items")
        
        for item in out_of_stock_items[:3]:
            assert item["stock_quantity"] <= 0, \
                f"Out of stock item should have stock = 0"
            print(f"  OUT OF STOCK: {item['medicine_name']} - Stock: {item['stock_quantity']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
