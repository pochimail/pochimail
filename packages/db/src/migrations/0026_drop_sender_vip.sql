-- Nothing ever set a VIP sender: the column only ever held 0.
ALTER TABLE sender_stats DROP COLUMN vip;
