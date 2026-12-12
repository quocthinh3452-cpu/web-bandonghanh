package com.project.companion.application.usecase;

import com.project.companion.application.port.in.RegisterInPort;
import com.project.companion.application.port.out.AuthOutPort;
import com.project.companion.infrastructure.persistence.entity.CompanionProfileEntity;
import com.project.companion.infrastructure.persistence.entity.UserEntity;
import com.project.companion.infrastructure.persistence.repository.CompanionRepository;
import com.project.companion.infrastructure.security.JwtService;
import com.project.companion.presentation.dto.AuthResponse;
import com.project.companion.presentation.dto.RegisterRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Service
@RequiredArgsConstructor
public class RegisterUseCase implements RegisterInPort {

    private final AuthOutPort authOutPort;
    private final CompanionRepository companionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Override
    @Transactional
    public AuthResponse execute(RegisterRequest request) {
        if (authOutPort.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email này đã được sử dụng!");
        }

        String role = request.getRole() != null ? request.getRole().toUpperCase() : "CUSTOMER";
        String gender = request.getGender() != null ? request.getGender() : "Nam";
        int age = request.getAge() != null ? request.getAge() : 22;
        String location = request.getLocation() != null && !request.getLocation().isBlank()
                ? request.getLocation()
                : "Hồ Chí Minh";
        long pricePerHour = request.getPricePerHour() != null && request.getPricePerHour() > 0
                ? request.getPricePerHour()
                : 200000L;

        UserEntity user = new UserEntity();
        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(role);
        user.setStatus((byte) 1);
        user.setGender(gender);
        user.setAge(age);
        user.setLocation(location);
        user.setPricePerHour(pricePerHour);

        UserEntity savedUser = authOutPort.saveUser(user);

        if ("COMPANION".equalsIgnoreCase(savedUser.getRole())) {
            CompanionProfileEntity profile = new CompanionProfileEntity();
            profile.setUser(savedUser);
            profile.setGender("Nữ".equalsIgnoreCase(gender) ? (byte) 0 : (byte) 1);
            profile.setAge(age);
            profile.setLocation(location);
            profile.setPricePerHour((int) pricePerHour);
            profile.setDescription("");
            String encodedName = URLEncoder.encode(savedUser.getFullName(), StandardCharsets.UTF_8);
            profile.setAvatarUrl("https://ui-avatars.com/api/?name=" + encodedName + "&background=random&size=256");
            companionRepository.save(profile);
        }

        String token = jwtService.generateToken(savedUser);

        return AuthResponse.builder()
                .token(token)
                .userId(savedUser.getId())
                .fullName(savedUser.getFullName())
                .email(savedUser.getEmail())
                .role(savedUser.getRole())
                .build();
    }
}