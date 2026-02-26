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
- [x] File upload for prescriptions

### All Patients View
- [x] Patient cards with avatar initials
- [x] Medicine list with days remaining badges
- [x] Status badges (Active, Low Stock, Expired)
- [x] Send WA, View, Delete actions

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

## What's Been Implemented (Feb 26, 2026)
- Complete full-stack application with all 8 pages
- FastAPI backend with MongoDB CRUD operations
- React frontend with professional healthcare UI
- WhatsApp web URL integration
- Mock OCR scanning functionality
- Toast notifications with Sonner
- **Stock Management feature (NEW)**:
  - Excel file upload for stock (Medicine Name + Quantity)
  - Medicine availability checking against patient prescriptions
  - Order list generation for out-of-stock/low-stock medicines
  - Stock status badges on patient cards (SHORT indicator)
  - Red highlighting for out-of-stock medicines

## Prioritized Backlog

### P0 (Critical) - DONE
All core MVP features implemented

### P1 (High Priority)
- Real OCR integration (Google Vision API or Tesseract.js)
- Automated reminder scheduling (cron jobs)
- Export patient data to CSV/PDF

### P2 (Medium Priority)
- WhatsApp Business API integration for automated sending
- Patient history timeline view
- Medicine inventory tracking
- Multiple user accounts with roles

### P3 (Future)
- Mobile app version
- SMS fallback for non-WhatsApp users
- Integration with pharmacy management systems
- Analytics dashboard with trends

## Next Tasks
1. Add real OCR scanning with Google Vision API
2. Implement automated reminder scheduling
3. Add patient edit functionality
4. Bulk import patients from CSV
