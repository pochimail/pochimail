// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/.
//
// Taken from Thunderbird's ISPDB; see ../NOTICE. The upstream files carry no header of their own.

/** Each provider's domains and first incoming IMAP server, under its upstream file name. */
export const ISPDB = {
  // me.com.xml
  icloud: {
    domains: ["mac.com", "me.com", "icloud.com"],
    hostname: "imap.mail.me.com",
    port: 993,
  },
  // messagingengine.com.xml
  fastmail: {
    domains: ["messagingengine.com"],
    hostname: "imap.fastmail.com",
    port: 993,
  },
  // yahoo.com.xml
  yahoo: {
    domains: [
      "yahoo.com",
      "yahoo.ca",
      "yahoo.de",
      "yahoo.it",
      "yahoo.fr",
      "yahoo.es",
      "yahoo.se",
      "yahoo.co.in",
      "yahoo.co.uk",
      "yahoo.co.nz",
      "yahoo.com.au",
      "yahoo.com.ar",
      "yahoo.com.br",
      "yahoo.com.mx",
      "ymail.com",
      "myyahoo.com",
      "rocketmail.com",
      "cox.net",
      "mail.am0.yahoodns.net",
      "am0.yahoodns.net",
      "yahoodns.net",
    ],
    hostname: "imap.mail.yahoo.com",
    port: 993,
  },
  // gmx.com.xml
  gmxCom: {
    domains: [
      "gmx.com",
      "gmx.tm",
      "gmx.us",
      "gmx.co.uk",
      "gmx.es",
      "gmx.fr",
      "gmx.ca",
      "gmx.cn",
      "gmx.co.in",
      "gmx.com.br",
      "gmx.com.my",
      "gmx.hk",
      "gmx.ie",
      "gmx.ph",
      "gmx.pt",
      "gmx.ru",
      "gmx.se",
      "gmx.sg",
      "gmx.tw",
      "gmx.com.tr",
      "gmx.it",
      "gmx.li",
    ],
    hostname: "imap.gmx.com",
    port: 993,
  },
  // gmx.net.xml
  gmxNet: {
    domains: [
      "gmx.net",
      "gmx.de",
      "gmx.at",
      "gmx.ch",
      "gmx.eu",
      "gmx.biz",
      "gmx.org",
      "gmx.info",
      "mein.gmx",
      "mail.gmx",
      "email.gmx",
    ],
    hostname: "imap.gmx.net",
    port: 993,
  },
} as const;
