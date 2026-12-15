import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSidebar } from '../../context/SidebarContext';

export default function Sidebar() {
  const { closeMobileSidebar } = useSidebar();

  // Read the logged-in user's information.
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    user = null;
  }

  const designation = String(
    user?.designation ?? user?.Designation ?? ''
  ).trim().toLowerCase();

  const isSE = designation === 'superintending engineer';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: 'bi-speedometer2' },
    { to: '/profile', label: 'Profile', icon: 'bi-person-badge' },
    { to: '/forms', label: 'Master Forms', icon: 'bi-ui-checks-grid' },
    { to: '/report', label: 'Report', icon: 'bi-file-earmark-text' },
    {
      to: '/document-management',
      label: 'Document Management',
      icon: 'bi-folder2-open'
    },
    { to: '/charts', label: 'Charts', icon: 'bi-bar-chart-line' },
    {
      to: "/maharashtra-map",
      label: "Maharashtra Map",
      icon: "bi-map"
    },
    { to: '/users', label: 'Users', icon: 'bi-people' },

    ...(isSE
      ? [{ to: '/settings', label: 'Settings', icon: 'bi-gear' }]
      : []),

    {
      to: '/privacy-policy',
      label: 'Privacy Policy',
      icon: 'bi-shield-lock'
    },
    {
      to: '/terms-conditions',
      label: 'Terms & Conditions',
      icon: 'bi-file-earmark-text'
    },
    { to: '/help', label: 'Help', icon: 'bi-question-circle' },
    {
      to: '/organization-structure',
      label: 'Organization Structure',
      icon: 'bi-diagram-3'
    },
    { to: '/user-guide', label: 'User Guide', icon: 'bi-book-half' },
    { to: '/logout', label: 'Logout', icon: 'bi-box-arrow-right' }
  ];

  return (
    <>
      <div
        className="sidebar-backdrop"
        onClick={closeMobileSidebar}
      />

      <aside
        className="admin-sidebar"
        id="adminSidebar"
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          <NavLink
            className="brand-mark"
            to="/"
            onClick={closeMobileSidebar}
            aria-label="NHM dashboard"
          >
            <span className="brand-icon">
              <img src="/assets/images/NHM.jpg" alt="NHM Logo" />
            </span>

            <span className="brand-copy">
              <span className="brand-title">
                {user?.designation || user?.Designation || 'User'}
              </span>
              <span className="brand-subtitle">IDW</span>
            </span>
          </NavLink>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
              onClick={closeMobileSidebar}
            >
              <span className="nav-icon">
                <i className={`bi ${item.icon}`} aria-hidden="true" />
              </span>
              <span className="nav-text">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot" />
          <span className="sidebar-footer-text">
            System running smoothly
          </span>
        </div>
      </aside>
    </>
  );
}

