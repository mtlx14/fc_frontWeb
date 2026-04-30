import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MapaActivos } from './mapa-activos';

describe('MapaActivos', () => {
  let component: MapaActivos;
  let fixture: ComponentFixture<MapaActivos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapaActivos],
    }).compileComponents();

    fixture = TestBed.createComponent(MapaActivos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
