// Domain khusus undangan: lets-make-pizza-together.vercel.app menampilkan /undangan-pizza
// (rewrite di vercel.json kalah oleh public/index.html, jadi dibelokkan di sini).
const PIZZA = /^(lets-make-pizza-together|letsmakepizzatogether|pizza-together)\.vercel\.app$/;

export const config = {matcher: ['/', '/tamu', '/tamu/']};

export default function middleware(request) {
  const url = new URL(request.url);
  if (!PIZZA.test(url.hostname)) return;
  const dest = url.pathname.startsWith('/tamu') ? '/undangan-pizza/tamu/index.html' : '/undangan-pizza/index.html';
  return new Response(null, {headers: {'x-middleware-rewrite': new URL(dest + url.search, url).toString()}});
}
