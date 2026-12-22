# Web sürümü: salam ve yakalama dengesi

## Klasik stok

- En fazla 6 klasik salam; yeni oyun 6 adetle başlar.
- Stok eksikse her 12 gerçek saniyede 1 adet yenilenir; doluyken fazladan stok/süre birikmez.
- Her başarılı atış stoğu 1 azaltır; ıskalanan atışın salamı geri verilmez.
- Güvenli alanda veya menüde engellenen atış stok tüketmez.
- Geri sayım menüde devam eder. Kayıtlı zaman sayesinde arka planda ve oyun kapalıyken geçen süre de yenilenmeye sayılır.
- Eski kayıtlar korunur; klasik stok bilgisi olmayan bir kayda ilk geçişte 6 klasik salam verilir.
- Yeni oyun: 6 klasik, mevcut başlangıç desteği olarak 12 baharatlı, 0 altın salam. Eski baharatlı/altın stoklar silinmez.

## Yakalama oranları

Normal (parlak olmayan), henüz dövüşte zayıflatılmamış kediler için, isabet eden her salam başına:

| Nadirlik | Klasik | Baharatlı | Altın |
| --- | ---: | ---: | ---: |
| Yaygın | %70 | %95 | %95 |
| Sıradışı | %40 | %95 | %95 |
| Nadir | %15 | %37,5 | %90 |
| Epik | %7,5 | %18,75 | %45 |
| Efsanevi | %5 | %10 | %20 |
| Mitik | %2 | %5 | %12 |

- Baharatlı çarpanı genelde 2,5; altın çarpanı 6. Efsanevi kedilerde bu çarpanlar 2 ve 4; son şansın üst sınırı %95.
- Parlak kedilerde temel şans ayrıca 0,75 ile çarpılır; sonra %95 sınırı uygulanır.
- Her deneme bağımsızdır; %1 şans, 100 denemede kesin yakalama anlamına gelmez.
- Yakalama animasyonundaki sallanmalar ayrı ayrı başarı zarı atmaz.
- Bu değerler Pokémon'un birebir formülü değildir; web prototipinin nadirlik dengesidir.
- Dövüş/zayıflatma çarpanı sıra tabanlı dövüş aşamasında eklenecek.

## Ödüller

- Epik, Efsanevi veya Mitik kedi yakalamak: kesin 1 baharatlı salam.
- Yalnızca Mitik kedi yakalamak: ek olarak %20 ihtimalle 1 altın salam.
- Yaygın/Sıradışı/Nadir yakalamalar, parlak olsalar bile bu salam ödüllerini vermez.
- Haritadaki altın salamlar toplandıktan 120 saniye sonra, baharatlı salamlar 60 saniye sonra yeniden belirir.
- Harita salamlarının bekleme süreleri de kaydedilir; menü açmak veya sayfayı yenilemek beklemeyi sıfırlamaz.
- Harita toplama miktarları korunur: altın +1, baharatlı +3.
- Boss ödül kuralı aynı yardımcıda isBoss ile desteklenir. Boss yenilgi akışı, Aslan boss aşamasında bu kurala bağlanacak.

Denge sabitleri ve stok/yakalama/ödül yardımcıları: js/economy.js.
