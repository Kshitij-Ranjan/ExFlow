package com.exflow.security;

import com.exflow.exception.ExFlowException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

/**
 * Extracts Bearer JWT tokens from incoming requests and populates SecurityContextHolder
 * with an {@link AuthenticatedOwnerPrincipal} when valid.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String AUTH_ERROR_CODE_ATTR = "exflow.auth.errorCode";
    public static final String AUTH_ERROR_MESSAGE_ATTR = "exflow.auth.errorMessage";
    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider) {
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            if (token.isEmpty()) {
                SecurityContextHolder.clearContext();
                request.setAttribute(AUTH_ERROR_CODE_ATTR, "INVALID_TOKEN");
                request.setAttribute(AUTH_ERROR_MESSAGE_ATTR, "Bearer authentication token must not be blank.");
            } else {
                try {
                    AuthenticatedOwnerPrincipal principal = jwtTokenProvider.parseAndValidate(token);
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(principal, null, Collections.emptyList());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                } catch (ExFlowException ex) {
                    SecurityContextHolder.clearContext();
                    request.setAttribute(AUTH_ERROR_CODE_ATTR, ex.getErrorCode());
                    request.setAttribute(AUTH_ERROR_MESSAGE_ATTR, ex.getMessage());
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
