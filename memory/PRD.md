# MedRemind Pro - Product Requirements Document

## Original Problem Statement
Build MedRemind Pro - Patient Pill Reminder System for pharmacists/healthcare providers to manage patient medicine schedules and send WhatsApp reminders.

## Architecture
- **Frontend**: React 19 with Tailwind CSS, Shadcn UI components
- **Backend**: FastAPI (Python) with async MongoDB (Motor)
- **Database**: MongoDB
- **WhatsApp**: Web URL approach (wa.me links - no API required)

## User Personas
1. **Pharmacist/Clinic Staff**: Primary user managing patient records and sending reminders
2. **Patients**: Receive WhatsApp reminders for medications

## Core Requirements (Implemented)

### Dashboard
- [x] Stats cards: Total Patients, WA Sent Today, Low Medicine Days, Expired
- [x] Today's Reminders list with quick send actions

### Patient Management
- [x] Add Patient form with details (name, phone, age, gender, doctor, date, time)
- [x] Dynamic medicine table (add/remove rows)
- [x] Medicine fields: name, dose, frequency, days, timing
- [x] Patient Edit functionality
- [x] Patient Delete functionality
- [x] Pause/Unpause reminders with quick-toggle buttons

### All Patients View
- [x] Patient cards with avatar initials
- [x] Medicine list with days remaining badges
- [x] Status badges (Active, Low Stock, Expired)
- [x] Send WA, Edit, Pause, Delete actions
- [x] Stock status badges on medicines (SHORT, qty/required for low stock)

### WhatsApp Integration
- [x] Preview modal with formatted message
- [x] Opens wa.me link with pre-filled message
- [x] Message includes medicine details, doctor, reminder time

### Bill Scanner (Mock)
- [x] Upload prescription image
- [x] Simulated OCR extraction
- [x] Transfer extracted medicines to Add Patient form

### Reminders
- [x] List of scheduled reminders by patient/medicine
- [x] Quick send WA action

### History
- [x] WhatsApp message log table
- [x] Status tracking (Sent, Delivered, Read)

### Settings
- [x] WhatsApp API key configuration (for future)
- [x] Default reminder time
- [x] Low medicine alert threshold
- [x] Custom message template with placeholders

### Advanced Stock Management (NEW - Feb 26, 2026)
- [x] Excel file upload with full format support:
  - Product Name, Product Pack, MRP, Batch, Expiry, Qty, Rate, Amount
- [x] Search functionality to filter medicines by name or batch
- [x] Stock availability logic: stock qty < (dose × days) = LOW STOCK
- [x] Three tabs: Stock List, Availability Check, Order List
- [x] Order List shows shortage column for medicines needing reorder
- [x] Stock status badges on patient cards showing:
  - GREEN badge with stock qty for in-stock medicines
  - AMBER badge with stock/required for low-stock medicines
  - RED "SHORT" badge for out-of-stock medicines

## What's Been Implemented (Feb 26, 2026)
- Complete full-stack application with all 8 pages
- FastAPI backend with MongoDB CRUD operations
- React frontend with professional healthcare UI
- WhatsApp web URL integration
- Mock OCR scanning functionality
- Toast notifications with Sonner
- **Advanced Stock Management feature**:
  - Excel file upload supporting 12,968+ items
  - All columns parsed: Product Name, Pack, MRP, Batch, Expiry, Qty, Rate, Amount
  - Smart availability checking based on dose × days calculation
  - Order list generation with shortage calculation
  - Real-time stock status badges on patient cards
  - Search functionality across stock items

## Prioritized Backlog

### P0 (Critical) - DONE
All core MVP features implemented including Advanced Stock Management

### P1 (High Priority)
- Real OCR integration (Google Vision API or Tesseract.js)
- Automated reminder scheduling (cron jobs)
- Export patient data to CSV/PDF

### P2 (Medium Priority)
- WhatsApp Business API integration for automated sending
- Patient history timeline view
- Multiple user accounts with roles
- Native mobile app (PWA or Capacitor)

### P3 (Future)
- SMS fallback for non-WhatsApp users
- Integration with pharmacy management systems
- Analytics dashboard with trends

## Next Tasks
1. Add real OCR scanning with Google Vision API
2. Implement automated reminder scheduling
3. Bulk import patients from CSV
4. Export functionality for reports
