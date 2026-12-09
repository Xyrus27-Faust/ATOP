import { useNavigate } from 'react-router-dom';

const quickLinks = [
  'Home', 'About Us', 'Membership', 'Programs', 'News & Events', 'Resources', 'E-Library', 'Contact Us',
];

// Quick links that are real routes rather than sections of the home page.
const routeLinks = { 'E-Library': '/library' };

const programs = [
  'Capacity Building',
  'Conventions & Meetings',
  'Research & Publications',
  'Advocacy',
  'Partnerships',
];

const pageMap = {
  'Home': 'home',
  'About Us': 'about',
  'Membership': 'membership',
  'Programs': 'programs',
  'News & Events': 'news',
  'Resources': 'resources',
  'Contact Us': 'contact'
};

export default function Footer({ setCurrentPage }) {
  const navigate = useNavigate();
  return (
    <footer className="footer" id="footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand */}
          <div className="footer-brand">
            <div className="footer-logo">
              <img src="/Untitled.png" alt="ATOP Logo" style={{ width: '44px', height: '44px', objectFit: 'contain' }} />
              <div className="logo-text">
                <span className="atop-acronym">atop</span>
                <span className="atop-full" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  Association of Tourism Officers<br />of the Philippines, Inc.
                </span>
              </div>
            </div>
            <p className="footer-tagline">
              Uniting Tourism Leaders.<br />Building Better Destinations.
            </p>
          </div>

          {/* Quick Links */}
          <div className="footer-col">
            <h5>Quick Links</h5>
            <ul>
              {quickLinks.map((link) => (
                <li key={link}>
                  <a 
                    href={routeLinks[link] ?? '#'}
                    id={`footer-link-${link.toLowerCase().replace(/[\s&]/g, '-')}`}
                    onClick={(e) => {
                      e.preventDefault();
                      if (routeLinks[link]) return navigate(routeLinks[link]);
                      setCurrentPage(pageMap[link]);
                      window.scrollTo(0, 0);
                    }}
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Programs */}
          <div className="footer-col">
            <h5>Programs</h5>
            <ul>
              {programs.map((prog) => (
                <li key={prog}>
                  <a 
                    href="#" 
                    id={`footer-prog-${prog.toLowerCase().replace(/[\s&]/g, '-')}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setCurrentPage('programs');
                      window.scrollTo(0, 0);
                    }}
                  >
                    {prog}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="footer-col">
            <h5>Contact Us</h5>
            <ul className="footer-contact-list">
              <li>
                <i className="fas fa-map-marker-alt"></i>
                <span>
                  City Tourism and Cultural Affairs Office, 2nd Floor,
                  City Hall Building, City of Koronadal, 9506
                </span>
              </li>
              <li>
                <i className="fas fa-envelope"></i>
                <span>atoppearlawards2026@gmail.com</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="footer-bottom">
          <p>© 2026 Association of Tourism Officers of the Philippines, Inc. (ATOP). All Rights Reserved.</p>
        </div>
      </div>

      {/* Gold accent bar */}
      <div className="footer-bar-gold" aria-hidden="true"></div>
    </footer>
  );
}

