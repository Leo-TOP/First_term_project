import './styles.css'
import knight from '../assets/knight-v1.png'
import { start } from './ui/controller'

const image = document.querySelector<HTMLImageElement>('#hero-knight')
if (image) image.src = knight
void start()
