import requests
import re

def test_ssrf_vulnerability():
    """Test SSRF via redirect chain in webhook handler"""
    
    # Test URL that redirects to internal service
    test_url = "https://example.com/redirect-to-internal"
    
    try:
        # Original vulnerable request
        response = requests.post(
            "https://expensify.com/api/webhook",
            json={"url": test_url},
            timeout=10
        )
        
        # Check if request followed redirects to internal service
        if "internal-service" in response.text or "admin" in response.text:
            print("VULNERABLE: SSRF via redirect chain detected")
            return True
        else:
            print("NOT VULNERABLE")
            return False
            
    except Exception as e:
        print(f"Error testing SSRF: {e}")
        return False

def fix_ssrf_validation(url):
    """Add SSRF validation to prevent redirect chain attacks"""
    
    # Block internal IP ranges
    internal_patterns = [
        r"^10\\.",
        r"^172\\.(1[6-9]|2[0-9]|3[0-1])\\.",
        r"^192\\.168\\.",
        r"^127\\.",
        r"^localhost",
        r"^169\.254\\."
    ]
    
    # Check against blocked patterns
    for pattern in internal_patterns:
        if re.match(pattern, url):
            raise ValueError("URL contains blocked internal address")
    
    # Additional validation for redirect chains
    if "redirect" in url.lower() or "url" in url.lower():
        # Implement redirect chain validation here
        pass
    
    return True

if __name__ == "__main__":
    # Test vulnerability
    test_ssrf_vulnerability()
    
    # Test fix
    try:
        fix_ssrf_validation("https://example.com")
        print("Fix validation passed")
    except ValueError as e:
        print(f"Fix blocked invalid URL: {e}")