-- Japanese prefectures and designated cities were stored as if they were one sender's domain. The rows are
-- removed so the backfill reads those senders again.
DELETE FROM sender_domain WHERE domain IN (
  'aichi.jp', 'akita.jp', 'aomori.jp', 'chiba.jp', 'ehime.jp', 'fukui.jp',
  'fukuoka.jp', 'fukushima.jp', 'gifu.jp', 'gunma.jp', 'hiroshima.jp', 'hokkaido.jp',
  'hyogo.jp', 'ibaraki.jp', 'ishikawa.jp', 'iwate.jp', 'kagawa.jp', 'kagoshima.jp',
  'kanagawa.jp', 'kawasaki.jp', 'kitakyushu.jp', 'kobe.jp', 'kochi.jp', 'kumamoto.jp',
  'kyoto.jp', 'mie.jp', 'miyagi.jp', 'miyazaki.jp', 'nagano.jp', 'nagasaki.jp',
  'nagoya.jp', 'nara.jp', 'niigata.jp', 'oita.jp', 'okayama.jp', 'okinawa.jp',
  'osaka.jp', 'saga.jp', 'saitama.jp', 'sapporo.jp', 'sendai.jp', 'shiga.jp',
  'shimane.jp', 'shizuoka.jp', 'tochigi.jp', 'tokushima.jp', 'tokyo.jp', 'tottori.jp',
  'toyama.jp', 'wakayama.jp', 'yamagata.jp', 'yamaguchi.jp', 'yamanashi.jp', 'yokohama.jp'
);
