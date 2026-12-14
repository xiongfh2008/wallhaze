-- Welcome pilot is opt-in. A singleton lock serializes grants across API replicas.
CREATE TABLE welcome_credit_control(id integer PRIMARY KEY CHECK(id=1));
INSERT INTO welcome_credit_control(id) VALUES(1);
CREATE TABLE welcome_credit_grants(
  user_id text PRIMARY KEY REFERENCES users(id),
  identity_hash text NOT NULL UNIQUE,
  credits integer NOT NULL CHECK(credits>0),
  granted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX welcome_credit_grants_time ON welcome_credit_grants(granted_at);
