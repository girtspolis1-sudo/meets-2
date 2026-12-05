import './sports.css';

// Shown at once when the Sports tab, a league or the youth page is opened, while
// the server renders the page, instead of the previous page staying on screen.
export default function SportsLoading(){
 return <section className="section catalog listing-page sports-page sports-loading" aria-busy="true">
  <p className="lead" role="status">Ielādē spēles…</p>
  <ul className="sports-skeleton" aria-hidden="true">{[0,1,2,3,4,5].map(i=><li key={i}/>)}</ul>
 </section>;
}
