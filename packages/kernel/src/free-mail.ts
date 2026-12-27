export const FREE_MAIL_HOSTS: ReadonlySet<string> = new Set(
  [
    "gmail.com googlemail.com icloud.com me.com mac.com proton.me protonmail.com pm.me",
    "outlook.com hotmail.com live.com msn.com outlook.fr hotmail.fr live.fr hotmail.co.uk live.co.uk",
    "outlook.jp hotmail.co.jp live.jp yahoo.com yahoo.fr yahoo.co.uk yahoo.co.jp ymail.com rocketmail.com",
    "aol.com mail.com zoho.com gmx.com gmx.de gmx.net web.de t-online.de libero.it yandex.com yandex.ru mail.ru",
    "comcast.net verizon.net att.net btinternet.com qq.com 163.com 126.com naver.com daum.net hanmail.net",
    "orange.fr wanadoo.fr free.fr sfr.fr neuf.fr bbox.fr laposte.net",
    "docomo.ne.jp ezweb.ne.jp au.com softbank.ne.jp softbank.jp ymobile.ne.jp",
  ]
    .join(" ")
    .split(" "),
);
