import { SavedItemsList } from "@/components/workspace-items";

export default function SavedItemsPage() {
  return (
    <div className="container section">
      <div className="page-heading">
        <span className="eyebrow">Daftar simpan · Wishlist</span>
        <h1>Barang yang kamu incar.</h1>
        <p>Pantau barang layak pakai yang sudah kamu simpan agar mudah diajukan barter kapan saja.</p>
      </div>
      <SavedItemsList />
    </div>
  );
}
