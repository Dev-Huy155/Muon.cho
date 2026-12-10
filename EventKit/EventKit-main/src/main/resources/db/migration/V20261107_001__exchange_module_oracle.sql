-- =====================================================================
-- EventKit v6 : MODULE TRAO ĐỔI (đổi tạm / đổi hẳn)
-- Oracle migration for production / Oracle DB.
-- Flyway naming: V20261107_001__exchange_module_oracle.sql
-- =====================================================================

-- Nếu chạy lại migration, Flyway sẽ tự skip nếu đã tồn tại, nên không cần IF EXISTS.

-- ---------------------------------------------------------------------
-- 1) ITEMS: hồ sơ trao đổi + thông tin xác minh món đồ
-- ---------------------------------------------------------------------
ALTER TABLE ITEMS ADD (
    swap_temp           NUMBER(1)      DEFAULT 0 NOT NULL,
    swap_perm           NUMBER(1)      DEFAULT 0 NOT NULL,
    est_value           NUMBER(12,0),
    serial_no           VARCHAR2(100),
    serial_photo_url    VARCHAR2(500),
    holder_photo_url    VARCHAR2(500),
    receipt_photo_url   VARCHAR2(500),
    swap_review_status  VARCHAR2(20)   DEFAULT 'none' NOT NULL,
    swap_reject_reason  VARCHAR2(500)
);

ALTER TABLE ITEMS ADD CONSTRAINT ck_items_swap_flags
    CHECK (swap_temp IN (0,1) AND swap_perm IN (0,1));

ALTER TABLE ITEMS ADD CONSTRAINT ck_items_swap_review
    CHECK (swap_review_status IN ('none','pending','approved','rejected'));

ALTER TABLE ITEMS ADD CONSTRAINT ck_items_est_value
    CHECK (est_value IS NULL OR est_value > 0);

CREATE UNIQUE INDEX uq_items_serial ON ITEMS (
    CASE WHEN serial_no IS NOT NULL AND status IN ('pending_review','active') THEN serial_no END
);

-- ---------------------------------------------------------------------
-- 2) Quy tắc theo nhóm hàng
-- ---------------------------------------------------------------------
CREATE TABLE EXCHANGE_CATEGORY_RULES (
    category_id       NUMBER       PRIMARY KEY,
    allow_temp        NUMBER(1)    DEFAULT 0 NOT NULL,
    allow_perm        NUMBER(1)    DEFAULT 0 NOT NULL,
    require_serial    NUMBER(1)    DEFAULT 1 NOT NULL,
    max_temp_days     NUMBER(4)    DEFAULT 7 NOT NULL,
    warranty_days     NUMBER(3)    DEFAULT 3 NOT NULL,
    deposit_pct_temp  NUMBER(3)    DEFAULT 30 NOT NULL,
    deposit_pct_perm  NUMBER(3)    DEFAULT 10 NOT NULL,
    CONSTRAINT fk_excr_category FOREIGN KEY (category_id) REFERENCES CATEGORIES(category_id) ON DELETE CASCADE,
    CONSTRAINT ck_excr_flags CHECK (allow_temp IN (0,1) AND allow_perm IN (0,1) AND require_serial IN (0,1)),
    CONSTRAINT ck_excr_days  CHECK (max_temp_days BETWEEN 1 AND 90 AND warranty_days BETWEEN 0 AND 30),
    CONSTRAINT ck_excr_pct   CHECK (deposit_pct_temp BETWEEN 0 AND 100 AND deposit_pct_perm BETWEEN 0 AND 100)
);

-- Ví dụ:
-- INSERT INTO EXCHANGE_CATEGORY_RULES(category_id, allow_temp, allow_perm) VALUES (1, 1, 1);

-- ---------------------------------------------------------------------
-- 3) EXCHANGES: 1 dòng = 1 giao dịch trao đổi
-- ---------------------------------------------------------------------
CREATE TABLE EXCHANGES (
    exchange_id        VARCHAR2(36)  PRIMARY KEY,
    kind               VARCHAR2(10)  NOT NULL,
    proposer_id        NUMBER        NOT NULL,
    receiver_id        NUMBER        NOT NULL,
    proposer_item_id   NUMBER        NOT NULL,
    receiver_item_id   NUMBER        NOT NULL,
    proposer_value     NUMBER(12,0)  NOT NULL,
    receiver_value     NUMBER(12,0)  NOT NULL,
    topup_amount       NUMBER(12,0)  DEFAULT 0 NOT NULL,
    topup_payer_id     NUMBER,
    deposit_proposer   NUMBER(12,0)  DEFAULT 0 NOT NULL,
    deposit_receiver   NUMBER(12,0)  DEFAULT 0 NOT NULL,
    due_date           DATE,
    warranty_days      NUMBER(3)     DEFAULT 0 NOT NULL,
    status             VARCHAR2(20)  DEFAULT 'proposed' NOT NULL,
    message            VARCHAR2(500),
    contract_no        VARCHAR2(40),
    contract_text      CLOB,
    contract_hash      VARCHAR2(64),
    in_exchange_at     TIMESTAMP,
    settled_at        TIMESTAMP,
    dispute_reason     VARCHAR2(1000),
    dispute_by         NUMBER,
    outcome            VARCHAR2(30),
    admin_note        VARCHAR2(1000),
    version            NUMBER        DEFAULT 0 NOT NULL,
    expires_at         TIMESTAMP     NOT NULL,
    created_at         TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    updated_at         TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_ex_proposer FOREIGN KEY (proposer_id)      REFERENCES USERS(user_id),
    CONSTRAINT fk_ex_receiver FOREIGN KEY (receiver_id)      REFERENCES USERS(user_id),
    CONSTRAINT fk_ex_pitem    FOREIGN KEY (proposer_item_id) REFERENCES ITEMS(item_id),
    CONSTRAINT fk_ex_ritem    FOREIGN KEY (receiver_item_id) REFERENCES ITEMS(item_id),
    CONSTRAINT ck_ex_kind     CHECK (kind IN ('temp','perm')),
    CONSTRAINT ck_ex_status   CHECK (status IN ('proposed','accepted','signed','funded','in_exchange','disputed','settled','rejected','cancelled','expired')),
    CONSTRAINT ck_ex_users    CHECK (proposer_id <> receiver_id),
    CONSTRAINT ck_ex_items    CHECK (proposer_item_id <> receiver_item_id),
    CONSTRAINT ck_ex_values   CHECK (proposer_value > 0 AND receiver_value > 0 AND topup_amount >= 0 AND deposit_proposer >= 0 AND deposit_receiver >= 0),
    CONSTRAINT ck_ex_due      CHECK ((kind = 'temp' AND due_date IS NOT NULL) OR (kind = 'perm' AND due_date IS NULL)),
    CONSTRAINT ck_ex_topup    CHECK ((topup_amount = 0 AND topup_payer_id IS NULL) OR (topup_amount > 0 AND topup_payer_id IS NOT NULL)),
    CONSTRAINT ck_ex_outcome  CHECK (outcome IS NULL OR outcome IN ('release_all','refund_all','forfeit_proposer','forfeit_receiver'))
);

CREATE INDEX idx_ex_proposer ON EXCHANGES(proposer_id);
CREATE INDEX idx_ex_receiver ON EXCHANGES(receiver_id);
CREATE INDEX idx_ex_status   ON EXCHANGES(status);

CREATE UNIQUE INDEX uq_ex_active_pair ON EXCHANGES (
    CASE WHEN status IN ('proposed','accepted','signed','funded','in_exchange','disputed') THEN proposer_item_id END,
    CASE WHEN status IN ('proposed','accepted','signed','funded','in_exchange','disputed') THEN receiver_item_id END
);

-- ---------------------------------------------------------------------
-- 4) Các bảng phụ
-- ---------------------------------------------------------------------
CREATE TABLE EXCHANGE_STEPS (
    exchange_id    VARCHAR2(36)   NOT NULL,
    step           VARCHAR2(20)   NOT NULL,
    user_id        NUMBER         NOT NULL,
    evidence_urls  VARCHAR2(2000),
    serial_seen    VARCHAR2(100),
    note           VARCHAR2(500),
    ip             VARCHAR2(64),
    done_at        TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT pk_exchange_steps PRIMARY KEY (exchange_id, step, user_id),
    CONSTRAINT fk_exstep_ex   FOREIGN KEY (exchange_id) REFERENCES EXCHANGES(exchange_id) ON DELETE CASCADE,
    CONSTRAINT fk_exstep_user FOREIGN KEY (user_id)     REFERENCES USERS(user_id),
    CONSTRAINT ck_exstep_step CHECK (step IN ('sign','deposit','received','returned','close_ok'))
);

CREATE TABLE EXCHANGE_LEDGER (
    ledger_id    NUMBER        GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    exchange_id  VARCHAR2(36)  NOT NULL,
    user_id      NUMBER        NOT NULL,
    entry_type   VARCHAR2(10)  NOT NULL,
    amount       NUMBER(12,0)  NOT NULL,
    note         VARCHAR2(300),
    created_at   TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_exled_ex   FOREIGN KEY (exchange_id) REFERENCES EXCHANGES(exchange_id) ON DELETE CASCADE,
    CONSTRAINT fk_exled_user FOREIGN KEY (user_id)     REFERENCES USERS(user_id),
    CONSTRAINT ck_exled_type CHECK (entry_type IN ('HOLD','REFUND','PAYOUT')),
    CONSTRAINT ck_exled_amt  CHECK (amount > 0)
);
CREATE INDEX idx_exled_ex ON EXCHANGE_LEDGER(exchange_id);

CREATE TABLE EXCHANGE_EVENTS (
    event_id     NUMBER        GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    exchange_id  VARCHAR2(36)  NOT NULL,
    actor_id     NUMBER,
    action       VARCHAR2(30)  NOT NULL,
    from_status  VARCHAR2(20),
    to_status    VARCHAR2(20),
    note         VARCHAR2(1000),
    created_at   TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_exev_ex FOREIGN KEY (exchange_id) REFERENCES EXCHANGES(exchange_id) ON DELETE CASCADE
);
CREATE INDEX idx_exev_ex ON EXCHANGE_EVENTS(exchange_id);

CREATE TABLE EXCHANGE_ITEM_LOCKS (
    item_id      NUMBER        PRIMARY KEY,
    exchange_id  VARCHAR2(36)  NOT NULL,
    created_at   TIMESTAMP     DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT fk_exlock_item FOREIGN KEY (item_id)     REFERENCES ITEMS(item_id) ON DELETE CASCADE,
    CONSTRAINT fk_exlock_ex   FOREIGN KEY (exchange_id) REFERENCES EXCHANGES(exchange_id) ON DELETE CASCADE
);
CREATE INDEX idx_exlock_ex ON EXCHANGE_ITEM_LOCKS(exchange_id);

-- ---------------------------------------------------------------------
-- 5) Bảng chuyển trạng thái hợp lệ
-- ---------------------------------------------------------------------
CREATE TABLE EXCHANGE_TRANSITIONS (
    from_status VARCHAR2(20) NOT NULL,
    to_status   VARCHAR2(20) NOT NULL,
    CONSTRAINT pk_exchange_transitions PRIMARY KEY (from_status, to_status)
);

INSERT INTO EXCHANGE_TRANSITIONS VALUES ('proposed','accepted');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('proposed','rejected');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('proposed','cancelled');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('proposed','expired');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('accepted','signed');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('accepted','cancelled');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('signed','funded');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('signed','cancelled');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('funded','in_exchange');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('funded','cancelled');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('funded','disputed');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('in_exchange','settled');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('in_exchange','disputed');
INSERT INTO EXCHANGE_TRANSITIONS VALUES ('disputed','settled');
COMMIT;

-- ---------------------------------------------------------------------
-- 6) Trigger Oracle
-- ---------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_exchanges_flow_guard
BEFORE UPDATE ON EXCHANGES
FOR EACH ROW
DECLARE
    v NUMBER;
BEGIN
    IF :NEW.status <> :OLD.status THEN
        SELECT COUNT(*) INTO v FROM EXCHANGE_TRANSITIONS
         WHERE from_status = :OLD.status AND to_status = :NEW.status;
        IF v = 0 THEN
            RAISE_APPLICATION_ERROR(-20010,
                'Chuyen trang thai khong hop le: ' || :OLD.status || ' -> ' || :NEW.status);
        END IF;
        IF :NEW.status IN ('settled','rejected','cancelled','expired') THEN
            :NEW.settled_at := SYSTIMESTAMP;
        END IF;
        IF :NEW.status = 'in_exchange' THEN
            :NEW.in_exchange_at := SYSTIMESTAMP;
        END IF;
    END IF;
    :NEW.updated_at := SYSTIMESTAMP;
END;
/

CREATE OR REPLACE TRIGGER trg_rentals_block_locked_item
BEFORE INSERT ON RENTALS
FOR EACH ROW
DECLARE
    v NUMBER;
BEGIN
    SELECT COUNT(*) INTO v FROM EXCHANGE_ITEM_LOCKS WHERE item_id = :NEW.item_id;
    IF v > 0 THEN
        RAISE_APPLICATION_ERROR(-20020, 'San pham dang nam trong mot giao dich trao doi, chua the thue.');
    END IF;
END;
/

ALTER TABLE RENTALS ADD (
    RECIPIENT_NAME VARCHAR2(255),
    RECIPIENT_PHONE VARCHAR2(50),
    RECIPIENT_ADDRESS CLOB
);
