        SELECT
            r.job_id,
            r.store_id,
            r.medicine_id,
            r.quantity,
            r.status,
            s.sale_id,
            s.sale_date
        FROM refill_jobs r
        LEFT JOIN sales s
            ON s.store_id = r.store_id
            AND s.medicine_id = r.medicine_id
        WHERE r.job_id = 1;