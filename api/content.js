import {readContent} from '../server/admin-store.mjs';
export default {
  async fetch() {
    try {
      const content = await readContent();
      return Response.json(content, {headers: {'Cache-Control': 'public, max-age=0, s-maxage=10, stale-while-revalidate=20'}});
    } catch (e) {
      // Jangan kirim konten bawaan saat gagal: itu memunculkan lagi banner yang sudah dihapus.
      return Response.json({error: 'Konten belum bisa dimuat.'}, {status: 503, headers: {'Cache-Control': 'no-store'}});
    }
  }
};
