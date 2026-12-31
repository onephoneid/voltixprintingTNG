import {fetchRecentOrders} from '../server/recent-orders.mjs';
import {voltiApi} from '../server/volti-api.mjs';
import {pesananApi} from '../server/pesanan-api.mjs';
import {akunApi} from '../server/akun-api.mjs';

export default {
  async fetch(request) {
    const q = new URL(request.url).searchParams;
    if (q.get('volti') === '1') return voltiApi.fetch(request); // chat "Tanya Volti"
    if (q.get('pesanan') === '1') return pesananApi.fetch(request); // jadwal pesanan banner
    if (q.get('akun') === '1') return akunApi.fetch(request); // akun pelanggan
    if (request.method !== 'GET') return new Response(null, {status: 405, headers: {Allow: 'GET'}});
    try {
      const items = await fetchRecentOrders();
      return Response.json({items}, {headers: {'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=900'}});
    } catch {
      return Response.json({items: []}, {headers: {'Cache-Control': 'public, max-age=0, s-maxage=60'}});
    }
  }
};
