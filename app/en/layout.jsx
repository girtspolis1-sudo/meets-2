import DocumentLang from './document-lang.jsx';
import '../components/event-row.css';
import './en.css';

export default function EnglishLayout({children}){
 return <div lang="en" className="en"><DocumentLang/>{children}</div>;
}
