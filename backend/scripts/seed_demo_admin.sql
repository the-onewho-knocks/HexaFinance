-- Run with psql against the local preview after creating its demo administrator.
-- All prices, fills, expenses and historical valuations below are illustrative.
BEGIN;
DO $$
DECLARE
    account uuid;
    opening_cash numeric;
    snapshot record;
BEGIN
    SELECT id, fake_balance INTO STRICT account, opening_cash FROM users
    WHERE email = 'admin@hexafinance.test' AND is_admin FOR UPDATE;

    IF EXISTS (SELECT 1 FROM transactions WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM portfolio_items WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM expenses WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM planned_expenses WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM price_alerts WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM networth WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM networth_history WHERE user_id = account)
        OR EXISTS (SELECT 1 FROM networth_breakdown WHERE user_id = account) THEN
        RAISE NOTICE 'Demo account already has activity; skipping seed.';
        RETURN;
    END IF;

    INSERT INTO transactions (id,user_id,symbol,side,quantity,price,total,created_at)
    SELECT gen_random_uuid(),account,symbol,side,qty,price,qty*price,now()-age*interval '1 day'
    FROM (VALUES ('AAPL','buy',6,322.50,28), ('MSFT','buy',4,419.90,24),
        ('NVDA','buy',10,117.20,20), ('AAPL','sell',2,337.40,13),
        ('SPY','buy',2,700.50,8), ('NVDA','sell',3,125.25,3)) t(symbol,side,qty,price,age);

    INSERT INTO portfolio_items (id,user_id,stock_symbol,quantity,avg_price,created_at,updated_at)
    SELECT gen_random_uuid(),account,symbol,sum(CASE side WHEN 'buy' THEN quantity ELSE -quantity END),
        sum(total) FILTER (WHERE side='buy') / sum(quantity) FILTER (WHERE side='buy'),
        min(created_at),max(created_at)
    FROM transactions WHERE user_id=account GROUP BY symbol;

    UPDATE users SET fake_balance = opening_cash + (SELECT sum(CASE side WHEN 'buy' THEN -total ELSE total END)
        FROM transactions WHERE user_id=account), updated_at=now() WHERE id=account;

    INSERT INTO expenses (id,user_id,amount,category,description,date)
    SELECT gen_random_uuid(),account,amount,category,description,now()-age*interval '1 day'
    FROM (VALUES (74.80,'Food','Weekly groceries',18), (35,'Transport','Transit pass',14),
        (62.50,'Utilities','Home internet',11), (48,'Education','Financial accounting workbook',7),
        (26.40,'Food','Lunch with colleagues',4), (22,'Entertainment','Cinema tickets',0)) e(amount,category,description,age);

    INSERT INTO planned_expenses (id,user_id,title,amount,note,date)
    SELECT gen_random_uuid(),account,title,amount,note,current_date+days
    FROM (VALUES ('Annual transit pass',360,'Renew commuter pass',12),
        ('Weekend trip',280,'Train tickets and lodging',24),('Course enrollment',195,'Spring course fee',35)) p(title,amount,note,days);

    INSERT INTO price_alerts (id,user_id,symbol,direction,threshold,created_at,triggered_at,triggered_price)
    VALUES (gen_random_uuid(),account,'AAPL','above',375,now()-interval '3 days',NULL,NULL),
        (gen_random_uuid(),account,'MSFT','below',390,now()-interval '2 days',NULL,NULL),
        (gen_random_uuid(),account,'NVDA','above',125,now()-interval '7 days',now()-interval '3 days',125.25);

    -- Mark each historical holding at its last simulated fill as of that day.
    FOR snapshot IN
        SELECT day, opening_cash + COALESCE((SELECT sum(CASE side WHEN 'buy' THEN -total ELSE total END)
            FROM transactions WHERE user_id=account AND created_at <= day),0)
            + COALESCE((SELECT sum(qty*mark) FROM (
                SELECT symbol, sum(CASE side WHEN 'buy' THEN quantity ELSE -quantity END) qty,
                    (array_agg(price ORDER BY created_at DESC))[1] mark
                FROM transactions WHERE user_id=account AND created_at <= day GROUP BY symbol) holdings),0)
            - COALESCE((SELECT sum(amount) FROM expenses WHERE user_id=account AND date <= day),0) AS worth
        FROM generate_series(now()-interval '28 days',now()-interval '1 day',interval '1 day') day
    LOOP
        INSERT INTO networth VALUES (gen_random_uuid(),account,snapshot.worth,snapshot.day);
        INSERT INTO networth_history (user_id,net_worth,timestamp) VALUES (account,snapshot.worth,snapshot.day);
    END LOOP;
END $$;
COMMIT;
