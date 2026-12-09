import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { PAGE_PATHS } from '@/lib/sitePages';

// The site header and footer around a page that has its own route (the E-Library, the evaluation),
// so it reads as part of the site instead of a separate page. `page` is the nav id to highlight.
export default function SiteLayout({ page, children }) {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const setCurrentPage = (id) => navigate(PAGE_PATHS[id] ?? '/');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <Header scrolled={scrolled} currentPage={page} setCurrentPage={setCurrentPage} />
      {children}
      <Footer setCurrentPage={setCurrentPage} />
    </>
  );
}
