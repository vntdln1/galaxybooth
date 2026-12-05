# Kode redeem Galaxy

Masukkan kode melalui Supabase Dashboard → Table Editor → `galaxy_redeem_codes` → Insert row.

Kolom untuk paket 5 export gratis:

```text
code: GALAXY5
benefit: credits
free_exports: 5
duration_hours: null
max_redemptions: 1
is_active: true
```

Kolom untuk free pass 24 jam:

```text
code: ORBIT24
benefit: day_pass
free_exports: 0
duration_hours: 24
max_redemptions: 1
is_active: true
```

`max_redemptions: 1` berarti kode hanya dapat dipakai sekali secara total. Untuk kode yang dapat dipakai 100 pengguna, ubah nilainya menjadi `100`.

Seorang pengguna tetap tidak dapat memakai kode yang sama dua kali karena database memakai aturan unik per akun dan per kode.
