import { Link } from 'react-router-dom';

export default function Brand({ to = '/', onClick }) {
  return <Link to={to} onClick={onClick} className="brand" aria-label="Baithak home"><img width="42" height="42" alt="" src="/baithak.svg"/>Baithak</Link>;
}
