
package com.project.companion.infrastructure.security;

import com.project.companion.infrastructure.persistence.entity.UserEntity;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
@Slf4j
public class JwtService {

    private static final String SECRET_KEY =
            "TCompanionSuperSecretKeyForJwtAuthentication2026!";

    private static final long EXPIRATION_MS =
            1000L * 60 * 60 * 24 * 7;

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(
                SECRET_KEY.getBytes(StandardCharsets.UTF_8)
        );
    }

    public String generateToken(UserEntity user) {
        return Jwts.builder()
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole())
                .issuedAt(new Date())
                .expiration(new Date(
                        System.currentTimeMillis() + EXPIRATION_MS
                ))
                .signWith(getSigningKey())
                .compact();
    }

    public String extractEmail(String token) {
        return extractAllClaims(token).getSubject();
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = extractAllClaims(token);

            if (claims.getExpiration() == null) {
                log.warn("JWT không có thời gian hết hạn.");
                return false;
            }

            boolean valid = claims.getExpiration().after(new Date());

            if (!valid) {
                log.warn("JWT đã hết hạn.");
            }

            return valid;

        } catch (Exception e) {
            log.warn(
                    "JWT validation failed: {} - {}",
                    e.getClass().getSimpleName(),
                    e.getMessage()
            );
            return false;
        }
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
