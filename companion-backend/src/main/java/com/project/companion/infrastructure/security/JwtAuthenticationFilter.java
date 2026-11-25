
package com.project.companion.infrastructure.security;

import com.project.companion.application.port.out.AuthOutPort;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final AuthOutPort authOutPort;

    // Bỏ qua JWT filter đối với các API đăng nhập, đăng ký
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        return path.startsWith("/api/v1/auth/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7).trim();

        if (token.isEmpty() || !jwtService.isTokenValid(token)) {
            log.warn(
                    "JWT không hợp lệ tại endpoint: {}",
                    request.getRequestURI()
            );

            response.sendError(
                    HttpServletResponse.SC_UNAUTHORIZED,
                    "Token đăng nhập không hợp lệ hoặc đã hết hạn."
            );
            return;
        }

        String email;

        try {
            email = jwtService.extractEmail(token);
        } catch (Exception e) {
            log.warn("Không thể đọc email từ JWT: {}", e.getMessage());

            response.sendError(
                    HttpServletResponse.SC_UNAUTHORIZED,
                    "Token không có thông tin tài khoản."
            );
            return;
        }

        if (email == null || email.isBlank()) {
            log.warn("JWT không chứa email.");

            response.sendError(
                    HttpServletResponse.SC_UNAUTHORIZED,
                    "Token không có thông tin tài khoản."
            );
            return;
        }

        if (SecurityContextHolder.getContext().getAuthentication() == null) {

            var user = authOutPort.findByEmail(email).orElse(null);

            if (user == null) {
                log.warn("Không tìm thấy tài khoản tương ứng với JWT.");

                response.sendError(
                        HttpServletResponse.SC_UNAUTHORIZED,
                        "Không tìm thấy tài khoản của token."
                );
                return;
            }

            var authorities = List.of(
                    new SimpleGrantedAuthority("ROLE_" + user.getRole())
            );

            var authToken =
                    new UsernamePasswordAuthenticationToken(
                            user,
                            null,
                            authorities
                    );

            SecurityContextHolder.getContext()
                    .setAuthentication(authToken);

            log.info(
                    "JWT xác thực thành công. URL: {}, User ID: {}, Role: {}",
                    request.getRequestURI(),
                    user.getId(),
                    user.getRole()
            );
        }

        filterChain.doFilter(request, response);
    }
}
