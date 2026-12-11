import { Component } from '@angular/core';
import { MainWidget } from '../../../shared/reusables/main-widget/main-widget';
import { Deck } from './deck';

/** Home: posts and ads, one card at a time. */
@Component({
  selector: 'app-home',
  imports: [Deck, MainWidget],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {}
