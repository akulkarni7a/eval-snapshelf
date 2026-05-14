ALTER TABLE "orders" ADD CONSTRAINT "email_check" CHECK (customer_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');
