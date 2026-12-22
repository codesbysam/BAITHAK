import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Brand from './Brand';
import CallArt from './CallArt';

export default function AuthLayout({ children, title, detail }) {
  return <div className="auth-page">
    <header className="site-header wrap"><Brand/><Link className="text-link" to="/"><ArrowLeft size={16}/> Back home</Link></header>
    <main className="auth-layout wrap">
      <div className="auth-panel">
        <h1>{title}</h1>
        <p>{detail}</p>
        {children}
      </div>
      <div className="auth-art"><CallArt/></div>
    </main>
  </div>;
}
