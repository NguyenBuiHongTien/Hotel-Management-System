import React, { useState } from 'react';
import { Home, Calendar, Bed, LogIn, Users, FileText, CreditCard, MessageSquare } from 'lucide-react';
import NavBar from '../components/NavBar';
import GuestReviews from '../components/GuestReviews';
import BookingsTab from '../components/receptionist/BookingsTab';
import RoomsTab from '../components/receptionist/RoomsTab';
import CheckInOutTab from '../components/receptionist/CheckInOutTab';
import GuestsTab from '../components/receptionist/GuestsTab';
import InvoicesTab from '../components/receptionist/InvoicesTab';
import PaymentsTab from '../components/receptionist/PaymentsTab';
import styles from '../styles/Dashboard.module.css';

const ReceptionistDashboard = ({ onLogout }) => {
  const [activeTab, setActiveTab] = useState('bookings');

  const tabs = [
    { id: 'bookings', label: 'Bookings', icon: Calendar },
    { id: 'rooms', label: 'Rooms', icon: Bed },
    { id: 'checkin', label: 'Check-in/Check-out', icon: LogIn },
    { id: 'guests', label: 'Guests', icon: Users },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'reviews', label: 'Guest reviews', icon: MessageSquare },
  ];

  return (
    <div className={styles.container}>
      <NavBar title="Front desk" icon={Home} onLogout={onLogout} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
      
      <main className={styles.content} id="workspace-content" tabIndex={-1}>


        {/* === TAB CONTENT === */}
        <div className={styles.tabContent}>
          {activeTab === 'bookings' && <BookingsTab />}
          {activeTab === 'rooms' && <RoomsTab />}
          {activeTab === 'checkin' && <CheckInOutTab />}
          {activeTab === 'guests' && <GuestsTab />}
          {activeTab === 'invoices' && <InvoicesTab />}
          {activeTab === 'payments' && <PaymentsTab />}
          {activeTab === 'reviews' && <GuestReviews />}
        </div>
      </main>
    </div>
  );
};

export default ReceptionistDashboard;
