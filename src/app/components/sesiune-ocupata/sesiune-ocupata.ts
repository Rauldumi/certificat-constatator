import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-sesiune-ocupata',
  standalone: true,
  templateUrl: './sesiune-ocupata.html',
  styleUrl: './sesiune-ocupata.css',
})
export class SesiuneOcupata {
  ocupatDe = input<string | null>(null);
  inchide = output<void>();

  onInchide() {
    this.inchide.emit();
  }
}
