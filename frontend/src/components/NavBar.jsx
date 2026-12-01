import React from 'react';
import { Hotel, LogOut } from 'lucide-react';
import styles from '../styles/NavBar.module.css';

const NavBar = ({ title, icon: Icon, onLogout, tabs = [], activeTab, onTabChange }) => (
  <>
    <a className={styles.skip} href="#workspace-content">Skip to content</a>
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.brandIcon}><Hotel size={23} aria-hidden="true" /></span>
        <span>HotelMaster<small>Hotel operations</small></span>
      </div>
      {tabs.length > 0 ? (
        <nav className={styles.navigation} aria-label={`${title} navigation`}>
          {tabs.map(({ id, label, icon: TabIcon }) => (
            <button
              key={id}
              type="button"
              className={styles.navItem}
              aria-current={id === activeTab ? 'page' : undefined}
              onClick={() => onTabChange(id)}
            >
              <TabIcon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
      ) : (
        <div className={styles.navigation}>
          <span className={styles.navItem} aria-current="page">
            <Icon size={18} aria-hidden="true" />
            {title}
          </span>
        </div>
      )}
      <button type="button" className={styles.logout} onClick={onLogout}>
        <LogOut size={18} aria-hidden="true" />
        Log out
      </button>
    </aside>
    <header className={styles.header}>
      <span className={styles.headerIcon}><Icon size={25} aria-hidden="true" /></span>
      <h1>{title}</h1>
    </header>
  </>
);

export default NavBar;

