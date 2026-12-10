package backend.EventKit_main.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Bat tac vu dinh ky (@Scheduled: RentalJobs, ExchangeJobs...) va gui email bat
 * dong bo (@Async). Clock duoc tiem vao service de test co the "dat gio" tuy y.
 */
@Configuration
@EnableScheduling
@EnableAsync
public class SchedulingConfig {

	@Bean
	public Clock clock() {
		return Clock.systemDefaultZone();
	}
}
