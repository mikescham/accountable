class DomainError(Exception):
    def __init__(
        self, code: str, message: str, *, status: int = 422, fields: dict | None = None
    ):
        super().__init__(message)
        self.code, self.message, self.status, self.fields = (
            code,
            message,
            status,
            fields or {},
        )
