from pydantic_settings import BaseSettings


class RazorpayConfig(BaseSettings):
    """Checked at import-time of the router that needs it."""

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
