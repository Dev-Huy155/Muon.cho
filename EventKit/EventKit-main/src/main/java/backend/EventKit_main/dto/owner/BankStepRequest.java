package backend.EventKit_main.dto.owner;

import lombok.Data;

/** Buoc 2 - tai khoan nhan tien. otp chi can khi DOI tai khoan da co. */
@Data
public class BankStepRequest {
    private String bankBin;
    private String bankName;
    private String accountNo;
    private String accountName;
    private String otp;
}
